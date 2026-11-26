import type {
	IDisplayOptions,
	INodeProperties,
	INodePropertyOptions,
	INodePropertyRouting,
	PostReceiveAction,
} from 'n8n-workflow';

/**
 * Building blocks of the node's resources. Every answer of the portal's API wraps its object in `data`, lists add
 * `meta.has_more` and `meta.next_cursor`, so the same few routing pieces serve all resources.
 */

export const DATA: PostReceiveAction = { type: 'rootProperty', properties: { property: 'data' } };

export function show(resource: string, operation?: string[]): IDisplayOptions {
	return { show: operation ? { resource: [resource], operation } : { resource: [resource] } };
}

export function operationField(
	resource: string,
	options: INodePropertyOptions[],
	defaultValue: string,
): INodeProperties {
	return {
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: show(resource),
		options,
		default: defaultValue,
	};
}

/**
 * One operation that answers a single object
 */
export function operation(
	name: string,
	value: string,
	action: string,
	description: string,
	method: 'GET' | 'POST' | 'PATCH',
	url: string,
): INodePropertyOptions {
	return {
		name,
		value,
		action,
		description,
		routing: { request: { method, url }, output: { postReceive: [DATA] } },
	};
}

/**
 * A list: one page with «Limit», or every page with «Return All» (cursor pagination, 100 rows a page)
 */
export function listOperation(name: string, action: string, description: string, url: string): INodePropertyOptions {
	const routing: INodePropertyRouting = {
		request: { method: 'GET', url },
		send: { paginate: '={{ $parameter.returnAll }}' },
		operations: {
			pagination: {
				type: 'generic',
				properties: {
					continue: '={{ !!($response.body && $response.body.meta && $response.body.meta.has_more) }}',
					request: {
						qs: {
							limit: 100,
							cursor: '={{ $response.body && $response.body.meta ? $response.body.meta.next_cursor : undefined }}',
						},
					},
				},
			},
		},
		output: { postReceive: [DATA] },
	};

	return { name, value: 'getAll', action, description, routing };
}

export function idField(
	resource: string,
	operations: string[],
	name: string,
	displayName: string,
	description: string,
): INodeProperties {
	return {
		displayName,
		name,
		type: 'string',
		required: true,
		default: '',
		placeholder: '123',
		description,
		displayOptions: show(resource, operations),
	};
}

export function pagingFields(resource: string): INodeProperties[] {
	return [
		{
			displayName: 'Return All',
			name: 'returnAll',
			type: 'boolean',
			default: false,
			description: 'Whether to return all results or only up to a given limit',
			displayOptions: show(resource, ['getAll']),
			routing: { send: { type: 'query', property: 'limit', value: '={{ $value ? 100 : undefined }}' } },
		},
		{
			displayName: 'Limit',
			name: 'limit',
			type: 'number',
			typeOptions: { minValue: 1, maxValue: 100 },
			default: 50,
			description: 'Max number of results to return',
			displayOptions: { show: { resource: [resource], operation: ['getAll'], returnAll: [false] } },
			routing: { send: { type: 'query', property: 'limit' } },
		},
	];
}

export function body(property: string, value?: string): INodePropertyRouting {
	return { send: value ? { type: 'body', property, value } : { type: 'body', property } };
}

export function query(property: string, value?: string): INodePropertyRouting {
	return { send: value ? { type: 'query', property, value } : { type: 'query', property } };
}

/**
 * A dropdown filled from a list endpoint of the portal: label and value come from each row
 */
export function lookup(
	url: string,
	label: string,
	value = '={{ $responseItem.id }}',
	qs: Record<string, string | number> = {},
	paged = true,
) {
	return {
		routing: {
			request: { method: 'GET' as const, url, qs: paged ? { limit: 100, ...qs } : qs },
			output: {
				postReceive: [
					DATA,
					{ type: 'setKeyValue' as const, properties: { name: label, value } },
					{ type: 'sort' as const, properties: { key: 'name' } },
				],
			},
		},
	};
}

export const PRIORITY_OPTIONS: INodePropertyOptions[] = [
	{ name: 'Low', value: 0 },
	{ name: 'Normal', value: 1 },
	{ name: 'High', value: 2 },
	{ name: 'Urgent', value: 3 },
	{ name: 'Critical', value: 4 },
];

export const UPDATED_AFTER: INodeProperties = {
	displayName: 'Updated After',
	name: 'updated_after',
	type: 'dateTime',
	default: '',
	description: 'Only rows changed after this time; handy for a scheduled sync',
	routing: query('updated_after'),
};

export const SEARCH: INodeProperties = {
	displayName: 'Search',
	name: 'q',
	type: 'string',
	default: '',
	description: 'Words to look for, as in the panel\'s search box',
	routing: query('q'),
};
