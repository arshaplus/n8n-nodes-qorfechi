import type { INodeProperties } from 'n8n-workflow';
import { body, idField, listOperation, operation, operationField, pagingFields, query, show, UPDATED_AFTER } from '../helpers';

/**
 * Orders, shop products and invoices: the store's side of the portal
 */

const ORDER = 'order';
const PRODUCT = 'product';
const INVOICE = 'invoice';

export const orderProperties: INodeProperties[] = [
	operationField(
		ORDER,
		[
			operation('Get', 'get', 'Get an order', 'Get one order with its customer, items and amounts', 'GET', '=/orders/{{ $parameter.orderId }}'),
			listOperation('Get Many', 'Get many orders', 'List orders, such as the paid ones since yesterday', '/orders'),
		],
		'getAll',
	),
	idField(ORDER, ['get'], 'orderId', 'Order ID', 'ID of the order'),
	...pagingFields(ORDER),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(ORDER, ['getAll']),
		options: [
			{ displayName: 'Paid', name: 'paid', type: 'boolean', default: true, description: 'Whether to list only paid (on) or unpaid (off) orders', routing: query('paid', '={{ $value ? "true" : "false" }}') },
			{ displayName: 'Status ID', name: 'status_id', type: 'number', default: 0, routing: query('status_id') },
			{ displayName: 'Created After', name: 'created_after', type: 'dateTime', default: '', routing: query('created_after') },
			UPDATED_AFTER,
		],
	},
];

// Each field knows its own place in the body, so the same list serves PATCH (flat) and the upsert's first row
const productFields = (prefix: string): INodeProperties[] => [
	{ displayName: 'Title', name: 'title', type: 'string', default: '', routing: body(prefix + 'title') },
	{ displayName: 'SKU', name: 'sku', type: 'string', default: '', description: 'Stock keeping code', routing: body(prefix + 'sku') },
	{ displayName: 'Barcode', name: 'barcode', type: 'string', default: '', routing: body(prefix + 'barcode') },
	{
		displayName: 'Price',
		name: 'price',
		type: 'number',
		default: 0,
		description: 'In the portal\'s money unit (rial on portals that show toman)',
		routing: body(prefix + 'price'),
	},
	{
		displayName: 'Discount Percent',
		name: 'discount_percent',
		type: 'number',
		typeOptions: { minValue: 0, maxValue: 100 },
		default: 0,
		description: 'Percent off the price; 0 removes the discount',
		routing: body(prefix + 'discount', '={{ { type: "percent", value: $value } }}'),
	},
	{
		displayName: 'Stock',
		name: 'stock',
		type: 'number',
		default: 0,
		description: 'Units in stock, recorded as a stock document',
		routing: body(prefix + 'stock'),
	},
	{
		displayName: 'Status',
		name: 'status',
		type: 'options',
		options: [
			{ name: 'Available', value: 'available' },
			{ name: 'Unavailable', value: 'unavailable' },
		],
		default: 'available',
		routing: body(prefix + 'status'),
	},
	{ displayName: 'Weight (Grams)', name: 'weight', type: 'number', default: 0, routing: body(prefix + 'weight') },
];

export const productProperties: INodeProperties[] = [
	operationField(
		PRODUCT,
		[
			{
				name: 'Create or Update',
				value: 'upsert',
				action: 'Create or update a product',
				description: 'Create a new record, or update the current one if it already exists (upsert)',
				routing: { request: { method: 'POST', url: '/products' }, output: { postReceive: [{ type: 'rootProperty', properties: { property: 'data' } }] } },
			},
			operation('Get', 'get', 'Get a product', 'Get one product with its price and stock', 'GET', '=/products/{{ $parameter.productId }}'),
			listOperation('Get Many', 'Get many products', 'List or find products', '/products'),
			operation('Update', 'update', 'Update a product', 'Change the price, stock or other fields of a product', 'PATCH', '=/products/{{ $parameter.productId }}'),
		],
		'getAll',
	),
	idField(PRODUCT, ['get', 'update'], 'productId', 'Product ID', 'ID of the product'),
	{
		displayName: 'Product Code',
		name: 'code',
		type: 'string',
		required: true,
		default: '',
		description: 'Your own code for the product; the product with this code is updated, otherwise a new one is made with it. Fields left out stay as they are.',
		displayOptions: show(PRODUCT, ['upsert']),
		routing: body('items[0].code'),
	},
	{
		displayName: 'Fields',
		name: 'upsertFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		description: 'A new product needs a title',
		displayOptions: show(PRODUCT, ['upsert']),
		options: productFields('items[0].'),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(PRODUCT, ['update']),
		options: productFields(''),
	},
	...pagingFields(PRODUCT),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(PRODUCT, ['getAll']),
		options: [
			{ displayName: 'Search', name: 'q', type: 'string', default: '', routing: query('q') },
			{ displayName: 'SKU', name: 'sku', type: 'string', default: '', routing: query('sku') },
			UPDATED_AFTER,
		],
	},
];

export const invoiceProperties: INodeProperties[] = [
	operationField(
		INVOICE,
		[
			operation('Get', 'get', 'Get an invoice', 'Get one invoice with its items and payments', 'GET', '=/invoices/{{ $parameter.invoiceId }}'),
			listOperation('Get Many', 'Get many invoices', 'List invoices, such as the unpaid ones past due', '/invoices'),
		],
		'getAll',
	),
	idField(INVOICE, ['get'], 'invoiceId', 'Invoice ID', 'ID of the invoice'),
	...pagingFields(INVOICE),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(INVOICE, ['getAll']),
		options: [
			{ displayName: 'Customer ID', name: 'customer_id', type: 'number', default: 0, routing: query('customer_id') },
			{ displayName: 'Due Before', name: 'due_before', type: 'dateTime', default: '', routing: query('due_before') },
			{ displayName: 'Issued After', name: 'issued_after', type: 'dateTime', default: '', routing: query('issued_after') },
			{ displayName: 'Number', name: 'number', type: 'string', default: '', routing: query('number') },
			{ displayName: 'Paid', name: 'is_paid', type: 'boolean', default: false, description: 'Whether to list only paid (on) or unpaid (off) invoices', routing: query('is_paid', '={{ $value ? "true" : "false" }}') },
			UPDATED_AFTER,
		],
	},
];
