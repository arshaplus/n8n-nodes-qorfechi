import {
	NodeApiError,
	NodeConnectionTypes,
	type IDataObject,
	type IHookFunctions,
	type IHttpRequestMethods,
	type ILoadOptionsFunctions,
	type INodePropertyOptions,
	type INodeType,
	type INodeTypeDescription,
	type IWebhookFunctions,
	type IWebhookResponseData,
	type JsonObject,
} from 'n8n-workflow';
import OBJECTS from './objects.json';
import { signatureMatches } from './signature';

// object → API path (under /api/v1) that reads one record; a {placeholder} takes the event's parent_id
const OBJECT_PATHS = new Map(OBJECTS as [string, string][]);

// Retries of one event keep its webhook-id; this many recent ids are kept to drop repeats
const SEEN_IDS = 50;

type Context = IHookFunctions | IWebhookFunctions | ILoadOptionsFunctions;

/**
 * A call to the portal's API with the credential's key; with missingOk a 404 (gone or never there) answers null
 */
async function api(
	this: Context,
	method: IHttpRequestMethods,
	path: string,
	body?: IDataObject,
	missingOk = false,
): Promise<IDataObject | null> {
	const credentials = await this.getCredentials('qorfechiApi');
	const base = String(credentials.portalUrl ?? '').replace(/\/+$/, '') + '/api/v1';

	try {
		return (await this.helpers.httpRequestWithAuthentication.call(this, 'qorfechiApi', {
			method,
			url: base + path,
			body,
			json: true,
			headers: { Accept: 'application/json' },
		})) as IDataObject;
	} catch (error) {
		if (missingOk && statusOf(error) === 404) return null;

		throw new NodeApiError(this.getNode(), error as JsonObject);
	}
}

function statusOf(error: unknown): number | undefined {
	const value = error as { httpCode?: string; statusCode?: number; response?: { status?: number }; cause?: { response?: { status?: number } } };

	return Number(value.httpCode ?? value.statusCode ?? value.response?.status ?? value.cause?.response?.status) || undefined;
}

export class QorfechiTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Qorfechi Trigger',
		name: 'qorfechiTrigger',
		icon: { light: 'file:qorfechi.svg', dark: 'file:qorfechi.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{ ($parameter.events || []).join(", ") }}',
		description: 'Starts the workflow when something happens in your Qorfechi portal',
		defaults: { name: 'Qorfechi Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'qorfechiApi', required: true }],
		// Empty responseData: n8n answers with the webhookResponse below instead of its own default text
		webhooks: [{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', responseData: '', path: 'webhook' }],
		properties: [
			{
				displayName:
					'The portal calls this workflow on its webhook address, so n8n needs a public https address. The key needs the webhooks scopes (role «Automation») and the portal its webhooks feature.',
				name: 'notice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Event Names or IDs',
				name: 'events',
				type: 'multiOptions',
				typeOptions: { loadOptionsMethod: 'getEvents' },
				required: true,
				default: [],
				description:
					'Events of the portal that start the workflow; the list shows only what this portal sends. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Fetch Full Record',
						name: 'fetchRecord',
						type: 'boolean',
						default: true,
						description:
							'Whether to read the whole record with the same key. Events carry only IDs, so the record never holds more than the key may see.',
					},
					{
						displayName: 'Drop Repeats',
						name: 'dropRepeats',
						type: 'boolean',
						default: true,
						description: 'Whether to skip an event the portal sends again after a failed delivery',
					},
				],
			},
		],
	};

	methods = {
		loadOptions: {
			async getEvents(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const answer = await api.call(this, 'GET', '/webhook-events');

				return ((answer?.data as IDataObject[]) ?? []).map((event) => ({
					name: `${String(event.title)} (${String(event.type)})`,
					value: String(event.type),
				}));
			},
		},
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (!data.endpointId) return false;

				const found = await api.call(this, 'GET', `/webhook-endpoints/${String(data.endpointId)}`, undefined, true);
				const endpoint = found?.data as IDataObject | undefined;

				const wanted = [...(this.getNodeParameter('events', []) as string[])].sort().join(',');
				const same =
					endpoint &&
					endpoint.url === this.getNodeWebhookUrl('default') &&
					endpoint.enabled === true &&
					[...((endpoint.events as string[]) ?? [])].sort().join(',') === wanted;
				if (same) return true;

				// Changed events, a new address, or turned off by the portal after days of failures: make it again
				if (endpoint) await api.call(this, 'DELETE', `/webhook-endpoints/${String(data.endpointId)}`, undefined, true);
				delete data.endpointId;
				delete data.secret;

				return false;
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const answer = await api.call(this, 'POST', '/webhook-endpoints', {
					url: this.getNodeWebhookUrl('default'),
					events: this.getNodeParameter('events', []) as string[],
					description: `n8n: ${this.getWorkflow().name ?? this.getWorkflow().id ?? ''}`.slice(0, 300),
				});
				const endpoint = (answer?.data ?? {}) as IDataObject;

				const data = this.getWorkflowStaticData('node');
				data.endpointId = endpoint.id;
				data.secret = endpoint.secret;

				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (data.endpointId) {
					try {
						// Already gone (removed in the panel, or turned off by the portal) counts as removed
						await api.call(this, 'DELETE', `/webhook-endpoints/${String(data.endpointId)}`, undefined, true);
					} catch (error) {
						this.logger.warn(`Qorfechi Trigger could not remove webhook address ${String(data.endpointId)} from the portal`, {
							error: (error as Error).message,
						});

						return false;
					}
				}
				delete data.endpointId;
				delete data.secret;
				delete data.seen;

				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const request = this.getRequestObject() as unknown as { rawBody?: Buffer };
		const headers = this.getHeaderData() as IDataObject;
		const payload = this.getBodyData() as IDataObject;
		const data = this.getWorkflowStaticData('node');
		const options = this.getNodeParameter('options', {}) as { fetchRecord?: boolean; dropRepeats?: boolean };

		const raw = request.rawBody ? request.rawBody.toString('utf8') : JSON.stringify(payload);
		const id = String(headers['webhook-id'] ?? '');
		if (!signatureMatches(String(data.secret ?? ''), id, String(headers['webhook-timestamp'] ?? ''), raw, String(headers['webhook-signature'] ?? ''))) {
			const response = this.getResponseObject();
			response.status(401).json({ error: 'invalid_signature' });

			return { noWebhookResponse: true };
		}

		// The portal's test from its webhooks page: answered, the workflow does not run
		if (payload.type === 'webhook.ping') return { webhookResponse: { received: true } };

		if (options.dropRepeats !== false) {
			const seen = Array.isArray(data.seen) ? (data.seen as string[]) : [];
			if (seen.includes(id)) return { webhookResponse: { received: true, repeat: true } };
			data.seen = [...seen, id].slice(-SEEN_IDS);
		}

		const event = (payload.data as IDataObject) ?? {};
		const item: IDataObject = {
			event: payload.type,
			event_id: payload.id,
			created_at: payload.created_at,
			livemode: payload.livemode,
			data: event,
		};

		const path = OBJECT_PATHS.get(String(event.object ?? ''));
		if (options.fetchRecord !== false && path && event.id && !String(payload.type).endsWith('.deleted')) {
			const parent = /\{[^}]+\}/.test(path);
			if (!parent || event.parent_id) {
				try {
					const url = '/' + path.replace(/\{[^}]+\}/, String(event.parent_id ?? '')) + '/' + String(event.id);
					item.record = (await api.call(this, 'GET', url))?.data;
				} catch (error) {
					// The key may not read this object (a scope it lacks): the event still runs, with the reason
					item.record_error = (error as Error).message;
				}
			}
		}

		return { workflowData: [this.helpers.returnJsonArray([item])], webhookResponse: { received: true } };
	}
}
