import {
	NodeApiError,
	type IDataObject,
	type ILoadOptionsFunctions,
	type INodePropertyOptions,
	type JsonObject,
} from 'n8n-workflow';

/**
 * Dropdowns filled from the portal's list endpoints. They are coded methods, not declarative `loadOptions.routing`:
 * n8n builds the node's AI Agent tool form (Qorfechi Tool) on top of this node's description, and when it loads a
 * routing dropdown for that form it copies the description without the inherited credentials and request defaults,
 * so every routing dropdown of the tool answered "Invalid URL". A method reads the credential itself and works in both.
 */

type Row = IDataObject;

/**
 * Rows of a list as dropdown options, sorted by their label
 */
export function toOptions(rows: Row[], label: (row: Row) => string, value: (row: Row) => string | number): INodePropertyOptions[] {
	return rows
		.map((row) => ({ name: label(row), value: value(row) }))
		.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * One page (up to 100 rows) of a list endpoint; paged = false for endpoints that take no limit
 */
async function rows(this: ILoadOptionsFunctions, path: string, qs: IDataObject = {}, paged = true): Promise<Row[]> {
	const credentials = await this.getCredentials('qorfechiApi');
	const base = String(credentials.portalUrl ?? '').replace(/\/+$/, '') + '/api/v1';

	try {
		const answer = (await this.helpers.httpRequestWithAuthentication.call(this, 'qorfechiApi', {
			method: 'GET',
			url: base + path,
			qs: paged ? { limit: 100, ...qs } : qs,
			json: true,
			headers: { Accept: 'application/json' },
		})) as IDataObject;

		return (answer?.data as Row[]) ?? [];
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject);
	}
}

const id = (row: Row) => Number(row.id);
const title = (row: Row) => String(row.title);
const name = (row: Row) => String(row.name);

export const loadOptions = {
	async getStages(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return toOptions(await rows.call(this, '/crm/pipeline-stages'), (row) => `${String(row.pipeline_title)} → ${String(row.title)}`, id);
	},

	async getLostReasons(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return toOptions(await rows.call(this, '/crm/lost-reasons', { is_active: 'true' }), title, title);
	},

	async getActivityTypes(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return toOptions(await rows.call(this, '/crm/activity-types'), title, id);
	},

	async getProjects(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return toOptions(
			await rows.call(this, '/work/projects', { is_completed: 'false' }),
			(row) => String(row.team_title || `Project #${String(row.id)}`),
			id,
		);
	},

	// People of the chosen project's team; every team member while no project is chosen
	async getProjectMembers(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		const project = this.getCurrentNodeParameter('projectId');
		const qs = project === undefined || project === null || project === '' ? {} : { project_id: project as string | number };

		return toOptions(await rows.call(this, '/work/team-members', qs), name, id);
	},

	async getMembers(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return toOptions(await rows.call(this, '/work/team-members'), name, id);
	},

	// The templates list is not paged (no limit parameter)
	async getTemplates(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return toOptions(await rows.call(this, '/notification-templates', {}, false), title, (row) => String(row.key));
	},

	// Sub-categories are labelled with their parent, as two branches may use the same title
	async getBlogCategories(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		const categories = await rows.call(this, '/blog/categories');
		const titles = new Map(categories.map((row) => [row.id, title(row)]));

		return toOptions(categories, (row) => (titles.has(row.parent_id) ? `${titles.get(row.parent_id)} → ${title(row)}` : title(row)), id);
	},
};
