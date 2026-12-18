// Runs on the built files: npm run build && npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Qorfechi } = require('../dist/nodes/Qorfechi/Qorfechi.node.js');

const node = new Qorfechi();

// Every field of the description, with the fields inside collections and fixed collections
function allFields(properties) {
	return properties.flatMap((field) => [
		field,
		...allFields((field.options ?? []).flatMap((option) => option.values ?? (option.type ? [option] : []))),
	]);
}

// A load-options context that answers the portal's list with the given rows and keeps each request
function context(rows, parameters = {}) {
	const requests = [];

	return {
		requests,
		getCredentials: async () => ({ portalUrl: 'https://shop.example.ir/', apiKey: 'qc_test', language: 'en' }),
		getCurrentNodeParameter: (name) => parameters[name],
		getNode: () => ({ name: 'Qorfechi', type: 'qorfechi' }),
		helpers: {
			httpRequestWithAuthentication: async (credentialType, options) => {
				requests.push({ credentialType, ...options });

				return { data: rows };
			},
		},
	};
}

test('every dropdown of the portal is a coded method, so it also loads in the AI Agent tool form', () => {
	const methods = node.methods.loadOptions;
	const dropdowns = allFields(node.description.properties).filter((field) => field.typeOptions?.loadOptions || field.typeOptions?.loadOptionsMethod);

	assert.ok(dropdowns.length >= 9, `found ${dropdowns.length} dropdowns`);
	for (const field of dropdowns) {
		assert.equal(field.typeOptions.loadOptions, undefined, `${field.name} still loads through routing`);
		assert.equal(typeof methods[field.typeOptions.loadOptionsMethod], 'function', `${field.name} names a missing method`);
	}
});

test('stages read one page with the credential and are labelled with their pipeline, sorted', async () => {
	const ctx = context([
		{ id: 2, pipeline_title: 'Sales', title: 'Contacted' },
		{ id: 1, pipeline_title: 'Sales', title: 'New lead' },
		{ id: 9, pipeline_title: 'Repairs', title: 'Received' },
	]);
	const options = await node.methods.loadOptions.getStages.call(ctx);

	assert.deepEqual(options, [
		{ name: 'Repairs → Received', value: 9 },
		{ name: 'Sales → Contacted', value: 2 },
		{ name: 'Sales → New lead', value: 1 },
	]);
	assert.equal(ctx.requests.length, 1);
	assert.equal(ctx.requests[0].credentialType, 'qorfechiApi');
	assert.equal(ctx.requests[0].method, 'GET');
	assert.equal(ctx.requests[0].url, 'https://shop.example.ir/api/v1/crm/pipeline-stages');
	assert.deepEqual(ctx.requests[0].qs, { limit: 100 });
});

test('each list asks its own endpoint and filter, and takes its own label and value', async () => {
	const cases = [
		['getLostReasons', '/crm/lost-reasons', { limit: 100, is_active: 'true' }, { id: 3, title: 'Too expensive' }, { name: 'Too expensive', value: 'Too expensive' }],
		['getActivityTypes', '/crm/activity-types', { limit: 100 }, { id: 4, title: 'Call' }, { name: 'Call', value: 4 }],
		['getProjects', '/work/projects', { limit: 100, is_completed: 'false' }, { id: 5, team_title: 'Sales follow-ups' }, { name: 'Sales follow-ups', value: 5 }],
		['getProjects', '/work/projects', { limit: 100, is_completed: 'false' }, { id: 6, team_title: null }, { name: 'Project #6', value: 6 }],
		['getMembers', '/work/team-members', { limit: 100 }, { id: 7, name: 'Sara Rahimi' }, { name: 'Sara Rahimi', value: 7 }],
		['getTemplates', '/notification-templates', {}, { key: 'order_ready', title: 'Order ready' }, { name: 'Order ready', value: 'order_ready' }],
	];

	for (const [method, path, qs, row, option] of cases) {
		const ctx = context([row]);
		assert.deepEqual(await node.methods.loadOptions[method].call(ctx), [option], method);
		assert.equal(ctx.requests[0].url, 'https://shop.example.ir/api/v1' + path, method);
		assert.deepEqual(ctx.requests[0].qs, qs, method);
	}
});

test('a blog sub-category is labelled with its parent', async () => {
	const ctx = context([
		{ id: 1, parent_id: null, title: 'Guides' },
		{ id: 2, parent_id: 1, title: 'Getting started' },
		{ id: 3, parent_id: 99, title: 'Its parent is on another page' },
	]);

	assert.deepEqual(await node.methods.loadOptions.getBlogCategories.call(ctx), [
		{ name: 'Guides', value: 1 },
		{ name: 'Guides → Getting started', value: 2 },
		{ name: 'Its parent is on another page', value: 3 },
	]);
	assert.equal(ctx.requests[0].url, 'https://shop.example.ir/api/v1/blog/categories');
	assert.deepEqual(ctx.requests[0].qs, { limit: 100 });
});

test('the assignee list follows the chosen project, and lists everyone while none is chosen', async () => {
	const chosen = context([{ id: 2, name: 'Sara Rahimi' }], { projectId: 1 });
	await node.methods.loadOptions.getProjectMembers.call(chosen);
	assert.deepEqual(chosen.requests[0].qs, { limit: 100, project_id: 1 });

	const none = context([], { projectId: '' });
	assert.deepEqual(await node.methods.loadOptions.getProjectMembers.call(none), []);
	assert.deepEqual(none.requests[0].qs, { limit: 100 });
});

test('a refused request reaches n8n as an API error of the node', async () => {
	const ctx = context([]);
	ctx.helpers.httpRequestWithAuthentication = async () => {
		throw Object.assign(new Error('Unauthorized'), { httpCode: '401' });
	};

	await assert.rejects(node.methods.loadOptions.getStages.call(ctx), (error) => error.name === 'NodeApiError');
});
