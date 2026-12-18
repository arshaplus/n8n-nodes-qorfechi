// Runs on the built files: npm run build && npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Qorfechi } = require('../dist/nodes/Qorfechi/Qorfechi.node.js');

const lists = new Qorfechi().description.properties
	.filter((field) => field.name === 'operation')
	.flatMap((field) => field.options.map((option) => ({ resource: field.displayOptions.show.resource[0], ...option })))
	.filter((option) => option.routing.operations?.pagination);

// n8n replaces the request's qs with the pagination's, so each page must carry the filters itself
test('every page of Return All keeps the filters and the sort', () => {
	assert.ok(lists.length >= 13, `found ${lists.length} lists`);

	for (const list of lists) {
		const { qs } = list.routing.operations.pagination.properties.request;
		const page = new Function('$request', '$response', `return (${qs.slice(3, -2)})`);
		const request = { qs: { limit: 100, status: 'open', sort: '-updated_at' } };
		const name = `${list.resource} ${list.value}`;

		assert.deepEqual(page(request, {}), { limit: 100, status: 'open', sort: '-updated_at' }, name);
		assert.deepEqual(page(request, { body: { meta: { has_more: true, next_cursor: 'abc' } } }), { limit: 100, status: 'open', sort: '-updated_at', cursor: 'abc' }, name);
		assert.deepEqual(request.qs, { limit: 100, status: 'open', sort: '-updated_at' }, `${name} leaves the request as it was`);
	}
});
