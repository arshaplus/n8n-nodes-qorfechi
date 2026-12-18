import type { INodeProperties, INodePropertyRouting } from 'n8n-workflow';
import { body, idField, listOperation, operation, operationField, pagingFields, query, SEARCH, show, UPDATED_AFTER } from '../helpers';

/**
 * The blog's admin side: posts in every state (not only the published ones), their categories and their comments. Tags
 * need no resource: a post takes them by name and a new name makes a new tag.
 */

const POST = 'blogPost';
const CATEGORY = 'blogCategory';
const COMMENT = 'blogComment';

const POST_STATUS = [
	{ name: 'Published', value: 'AVAILABLE', description: 'Public on the portal; a Publish At ahead schedules it' },
	{ name: 'Unpublished', value: 'UNAVAILABLE', description: 'Kept in the panel, not shown on the portal' },
];

/**
 * A text the portal keeps per language: written in the collection's Text Language, or in the credential's language
 */
function text(property: string, collection: string): INodePropertyRouting {
	const language = `$parameter.${collection}.text_language`;

	return body(property, `={{ ${language} ? Object.fromEntries([[${language}.trim().toLowerCase(), $value]]) : $value }}`);
}

const textLanguage: INodeProperties = {
	displayName: 'Text Language',
	name: 'text_language',
	type: 'string',
	default: '',
	placeholder: 'fa',
	description:
		'Two-letter code of the language these texts are in, such as fa, en or ar. Empty uses the credential\'s language; the texts of other languages stay as they are.',
};

// A list from the dropdown, or IDs from an expression as a list or a comma-separated text
const idList = '={{ (Array.isArray($value) ? $value : String($value).split(",")).filter(id => String(id).trim() !== "").map(Number) }}';

// Names from the field (English or Persian commas, or new lines), or a list from an expression
const nameList = '={{ (Array.isArray($value) ? $value : String($value).split(/[,،\\n]/)).map(name => String(name).trim()).filter(Boolean) }}';

const postFields = (collection: string): INodeProperties[] => [
	{
		displayName: 'Author ID',
		name: 'author_id',
		type: 'number',
		default: 0,
		description: 'User shown as the author; empty is the key\'s own user. Another author needs the users permission.',
		routing: body('author_id'),
	},
	{
		displayName: 'Category Names or IDs',
		name: 'category_ids',
		type: 'multiOptions',
		typeOptions: { loadOptionsMethod: 'getBlogCategories' },
		default: [],
		description:
			'The full list replaces the post\'s categories. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		routing: body('category_ids', idList),
	},
	{ displayName: 'Featured', name: 'is_featured', type: 'boolean', default: true, description: 'Whether the post is marked as featured', routing: body('is_featured') },
	{
		displayName: 'Image URL',
		name: 'image',
		type: 'string',
		default: '',
		placeholder: 'https://example.com/cover.jpg',
		description: 'Public https address of the featured image (JPG, PNG, WebP or GIF, up to 10 MB); the portal keeps its own copy. Empty removes the image.',
		routing: body('image', '={{ $value || null }}'),
	},
	{
		displayName: 'Publish At',
		name: 'published_at',
		type: 'dateTime',
		default: '',
		description: 'Publish time. A time ahead schedules a post whose status is Published, when the portal\'s plan has scheduling.',
		routing: body('published_at'),
	},
	{
		displayName: 'SEO Description',
		name: 'seo_description',
		type: 'string',
		typeOptions: { rows: 2 },
		default: '',
		description: 'Up to 500 characters',
		routing: text('seo_description', collection),
	},
	{ displayName: 'SEO Title', name: 'seo_title', type: 'string', default: '', description: 'Up to 191 characters', routing: text('seo_title', collection) },
	{ displayName: 'Show Author', name: 'is_visible_author', type: 'boolean', default: true, description: 'Whether the portal shows the author on the post', routing: body('is_visible_author') },
	{ displayName: 'Summary', name: 'summary', type: 'string', typeOptions: { rows: 3 }, default: '', description: 'Short text of the post\'s card, plain or HTML', routing: text('summary', collection) },
	{
		displayName: 'Tags',
		name: 'tags',
		type: 'string',
		default: '',
		placeholder: 'news, guide',
		description: 'Names, separated by commas. The full list replaces the post\'s tags, and a new name makes a new tag.',
		routing: body('tags', nameList),
	},
	textLanguage,
];

export const blogPostProperties: INodeProperties[] = [
	operationField(
		POST,
		[
			operation('Create', 'create', 'Create a blog post', 'Write a post, published or kept unpublished for someone to check', 'POST', '/blog/posts'),
			operation('Get', 'get', 'Get a blog post', 'Get one post with its body, categories, tags and publish state', 'GET', '=/blog/posts/{{ $parameter.postId }}'),
			listOperation('Get Many', 'Get many blog posts', 'List or find posts in any state, without their body', '/blog/posts'),
			operation('Update', 'update', 'Update a blog post', 'Edit a post, publish it, schedule it or take it off the portal', 'PATCH', '=/blog/posts/{{ $parameter.postId }}'),
		],
		'create',
	),
	idField(POST, ['get', 'update'], 'postId', 'Post ID', 'ID of the post'),
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show(POST, ['create']),
		routing: text('title', 'additionalFields'),
	},
	{
		displayName: 'Body (HTML)',
		name: 'text',
		type: 'string',
		typeOptions: { rows: 8 },
		required: true,
		default: '',
		placeholder: '<h2>Heading</h2><p>Text</p>',
		description: 'The post itself as HTML: headings, paragraphs, lists, links and images. Turn Markdown into HTML first, with n8n\'s Markdown node.',
		displayOptions: show(POST, ['create']),
		routing: text('text', 'additionalFields'),
	},
	{
		displayName: 'Status',
		name: 'status',
		type: 'options',
		options: POST_STATUS,
		default: 'UNAVAILABLE',
		description: 'Whether the post goes public right away. With the portal\'s review workflow, a key that may not publish always makes a draft.',
		displayOptions: show(POST, ['create']),
		routing: body('status'),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(POST, ['create']),
		options: postFields('additionalFields'),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(POST, ['update']),
		options: [
			{ displayName: 'Title', name: 'title', type: 'string', default: '', routing: text('title', 'updateFields') },
			{
				displayName: 'Body (HTML)',
				name: 'text',
				type: 'string',
				typeOptions: { rows: 8 },
				default: '',
				description: 'Replaces the whole body',
				routing: text('text', 'updateFields'),
			},
			{ displayName: 'Status', name: 'status', type: 'options', options: POST_STATUS, default: 'AVAILABLE', routing: body('status') },
			...postFields('updateFields'),
		],
	},
	...pagingFields(POST),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(POST, ['getAll']),
		options: [
			{ displayName: 'Author ID', name: 'author_id', type: 'number', default: 0, routing: query('author_id') },
			{ displayName: 'Featured', name: 'is_featured', type: 'boolean', default: true, description: 'Whether to list only featured (on) or other (off) posts', routing: query('is_featured', '={{ $value ? "true" : "false" }}') },
			{
				displayName: 'Publish State',
				name: 'publish_state',
				type: 'options',
				options: [
					{ name: 'Draft', value: 'draft' },
					{ name: 'In Review', value: 'review' },
					{ name: 'Published', value: 'published' },
					{ name: 'Scheduled', value: 'scheduled' },
					{ name: 'Unpublished', value: 'unavailable' },
				],
				default: 'published',
				routing: query('publish_state'),
			},
			{ displayName: 'Published After', name: 'published_after', type: 'dateTime', default: '', routing: query('published_after') },
			{ displayName: 'Published Before', name: 'published_before', type: 'dateTime', default: '', routing: query('published_before') },
			{ ...SEARCH, description: 'Words to look for in the title' },
			{
				displayName: 'Sort',
				name: 'sort',
				type: 'options',
				options: [
					{ name: 'Most Viewed First', value: '-hits' },
					{ name: 'Newest First', value: '-published_at' },
					{ name: 'Recently Changed First', value: '-updated_at' },
				],
				default: '-published_at',
				routing: query('sort'),
			},
			UPDATED_AFTER,
		],
	},
];

const categoryFields = (collection: string): INodeProperties[] => [
	{ displayName: 'Active', name: 'is_active', type: 'boolean', default: true, description: 'Whether the portal shows the category in its lists and menus', routing: body('is_active') },
	{ displayName: 'Description', name: 'description', type: 'string', typeOptions: { rows: 3 }, default: '', routing: text('description', collection) },
	{
		displayName: 'Parent Category Name or ID',
		name: 'parent_id',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getBlogCategories' },
		default: '',
		description:
			'Empty puts it at the top level. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		routing: body('parent_id', '={{ $value ? Number($value) : null }}'),
	},
	{ displayName: 'SEO Description', name: 'seo_description', type: 'string', typeOptions: { rows: 2 }, default: '', routing: text('seo_description', collection) },
	{ displayName: 'SEO Title', name: 'seo_title', type: 'string', default: '', routing: text('seo_title', collection) },
	textLanguage,
];

export const blogCategoryProperties: INodeProperties[] = [
	operationField(
		CATEGORY,
		[
			operation('Create', 'create', 'Create a blog category', 'Add a category for posts', 'POST', '/blog/categories'),
			operation('Get', 'get', 'Get a blog category', 'Get one category', 'GET', '=/blog/categories/{{ $parameter.categoryId }}'),
			listOperation('Get Many', 'Get many blog categories', 'List or find categories', '/blog/categories'),
			operation('Update', 'update', 'Update a blog category', 'Rename a category, move it or hide it', 'PATCH', '=/blog/categories/{{ $parameter.categoryId }}'),
		],
		'getAll',
	),
	idField(CATEGORY, ['get', 'update'], 'categoryId', 'Category ID', 'ID of the category'),
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show(CATEGORY, ['create']),
		routing: text('title', 'additionalFields'),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(CATEGORY, ['create']),
		options: categoryFields('additionalFields'),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(CATEGORY, ['update']),
		options: [
			{ displayName: 'Title', name: 'title', type: 'string', default: '', routing: text('title', 'updateFields') },
			...categoryFields('updateFields'),
		],
	},
	...pagingFields(CATEGORY),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(CATEGORY, ['getAll']),
		options: [
			{ displayName: 'Active', name: 'is_active', type: 'boolean', default: true, description: 'Whether to list only active (on) or hidden (off) categories', routing: query('is_active', '={{ $value ? "true" : "false" }}') },
			{ ...SEARCH, description: 'Words to look for in the title' },
			UPDATED_AFTER,
		],
	},
];

export const blogCommentProperties: INodeProperties[] = [
	operationField(
		COMMENT,
		[
			operation('Get', 'get', 'Get a blog comment', 'Get one comment with its answer', 'GET', '=/blog/comments/{{ $parameter.commentId }}'),
			listOperation('Get Many', 'Get many blog comments', 'List comments on posts, such as the ones waiting for approval', '/blog/comments'),
			operation('Update', 'update', 'Update a blog comment', 'Approve, hide or answer a comment', 'PATCH', '=/blog/comments/{{ $parameter.commentId }}'),
		],
		'getAll',
	),
	idField(COMMENT, ['get', 'update'], 'commentId', 'Comment ID', 'ID of the comment'),
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(COMMENT, ['update']),
		options: [
			{ displayName: 'Answer', name: 'answer', type: 'string', typeOptions: { rows: 4 }, default: '', description: 'The portal\'s answer, shown under the comment', routing: text('answer', 'updateFields') },
			{ displayName: 'Approved', name: 'is_approved', type: 'boolean', default: true, description: 'Whether the comment is shown on the portal', routing: body('is_approved') },
			textLanguage,
		],
	},
	...pagingFields(COMMENT),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(COMMENT, ['getAll']),
		options: [
			{ displayName: 'Approved', name: 'is_approved', type: 'boolean', default: false, description: 'Whether to list only approved (on) or waiting (off) comments', routing: query('is_approved', '={{ $value ? "true" : "false" }}') },
			{ displayName: 'Post ID', name: 'item_id', type: 'string', default: '', description: 'Only the comments of this post', routing: query('item_id') },
			{ ...SEARCH, description: 'Words to look for in the text and the name' },
			UPDATED_AFTER,
		],
	},
];
