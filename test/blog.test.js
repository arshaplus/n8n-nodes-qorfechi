// Runs on the built files: npm run build && npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Qorfechi } = require('../dist/nodes/Qorfechi/Qorfechi.node.js');

const properties = new Qorfechi().description.properties;

// The fields an operation of a resource shows, with the ones inside its collections
function fieldsOf(resource, operation) {
	return properties
		.filter((field) => field.displayOptions?.show?.resource?.includes(resource) && field.displayOptions.show.operation?.includes(operation))
		.flatMap((field) => (field.type === 'collection' ? field.options.map((option) => ({ ...option, collection: field.name })) : [field]));
}

// n8n's expression of a routing value, as plain JavaScript
function evaluate(expression, $value, $parameter = {}) {
	return new Function('$value', '$parameter', `return (${expression.slice(3, -2)})`)($value, $parameter);
}

const fieldOf = (resource, operation, name) => fieldsOf(resource, operation).find((field) => field.name === name);

test('a new post stays unpublished unless the workflow publishes it', () => {
	const status = fieldOf('blogPost', 'create', 'status');

	assert.equal(status.default, 'UNAVAILABLE');
	assert.equal(status.collection, undefined, 'always sent, as the portal publishes a post without a status');
	assert.equal(status.routing.send.property, 'status');
});

test('no blog operation deletes', () => {
	for (const resource of ['blogPost', 'blogCategory', 'blogComment']) {
		const { options } = properties.find((field) => field.name === 'operation' && field.displayOptions.show.resource.includes(resource));
		assert.ok(options.length > 0);
		for (const option of options) assert.notEqual(option.routing.request.method, 'DELETE');
	}
});

test('texts go in the credential\'s language, or in the language the collection names', () => {
	for (const [resource, operation, names] of [
		['blogPost', 'create', ['title', 'text', 'summary', 'seo_title', 'seo_description']],
		['blogPost', 'update', ['title', 'text', 'summary', 'seo_title', 'seo_description']],
		['blogCategory', 'create', ['title', 'description', 'seo_title', 'seo_description']],
		['blogCategory', 'update', ['title', 'description', 'seo_title', 'seo_description']],
		['blogComment', 'update', ['answer']],
	]) {
		const collection = fieldOf(resource, operation, 'text_language').collection;

		for (const name of names) {
			const { property, value } = fieldOf(resource, operation, name).routing.send;
			assert.equal(property, name);
			assert.equal(evaluate(value, 'Hello', { [collection]: {} }), 'Hello', `${resource} ${operation} ${name}`);
			assert.deepEqual(evaluate(value, 'Hello', { [collection]: { text_language: ' EN ' } }), { en: 'Hello' }, `${resource} ${operation} ${name}`);
		}
	}
});

test('tags and categories take a list or a separated text, and an empty one clears them', () => {
	const tags = fieldOf('blogPost', 'update', 'tags').routing.send.value;
	assert.deepEqual(evaluate(tags, 'news, راهنما، guide\n'), ['news', 'راهنما', 'guide']);
	assert.deepEqual(evaluate(tags, ['news', ' guide ']), ['news', 'guide']);
	assert.deepEqual(evaluate(tags, ''), []);

	const categories = fieldOf('blogPost', 'update', 'category_ids').routing.send.value;
	assert.deepEqual(evaluate(categories, [3, '4']), [3, 4]);
	assert.deepEqual(evaluate(categories, '3, 4'), [3, 4]);
	assert.deepEqual(evaluate(categories, []), []);
});
