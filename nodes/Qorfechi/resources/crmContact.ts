import type { INodeProperties } from 'n8n-workflow';
import { body, idField, listOperation, operation, operationField, pagingFields, query, show, UPDATED_AFTER } from '../helpers';

const R = 'crmContact';

const contactFields: INodeProperties[] = [
	{ displayName: 'First Name', name: 'name', type: 'string', default: '', routing: body('name') },
	{ displayName: 'Last Name', name: 'family', type: 'string', default: '', routing: body('family') },
	{
		displayName: 'Mobile',
		name: 'mobile',
		type: 'string',
		default: '',
		placeholder: '09121234567',
		description: 'Any usual Iranian form (09…, +98…, Persian digits); a number already in the CRM answers with the existing contact',
		routing: body('mobile'),
	},
	{ displayName: 'Phone', name: 'phone', type: 'string', default: '', routing: body('phone') },
	{ displayName: 'Email', name: 'email', type: 'string', placeholder: 'name@email.com', default: '', routing: body('email') },
	{
		displayName: 'Type',
		name: 'type',
		type: 'options',
		options: [
			{ name: 'Person', value: 'person' },
			{ name: 'Company', value: 'company' },
		],
		default: 'person',
		routing: body('type'),
	},
	{ displayName: 'Company', name: 'company', type: 'string', default: '', routing: body('company') },
	{ displayName: 'Description', name: 'description', type: 'string', typeOptions: { rows: 3 }, default: '', routing: body('description') },
	{ displayName: 'Contact Group ID', name: 'contact_group_id', type: 'number', default: 0, routing: body('contact_group_id') },
	{ displayName: 'Owner ID', name: 'owner_id', type: 'number', default: 0, routing: body('owner_id') },
];

export const crmContactProperties: INodeProperties[] = [
	operationField(
		R,
		[
			operation('Create', 'create', 'Create a CRM contact', 'Add a person or company to the CRM', 'POST', '/crm/contacts'),
			operation('Get', 'get', 'Get a CRM contact', 'Get one contact with their open cards', 'GET', '=/crm/contacts/{{ $parameter.contactId }}'),
			listOperation('Get Many', 'Get many CRM contacts', 'Find contacts by name or mobile', '/crm/contacts'),
			operation('Update', 'update', 'Update a CRM contact', 'Edit a contact', 'PATCH', '=/crm/contacts/{{ $parameter.contactId }}'),
		],
		'create',
	),

	idField(R, ['get', 'update'], 'contactId', 'Contact ID', 'ID of the CRM contact'),

	{
		displayName: 'Fields',
		name: 'fields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		description: 'A new contact needs a name or a mobile',
		displayOptions: show(R, ['create', 'update']),
		options: contactFields,
	},

	...pagingFields(R),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(R, ['getAll']),
		options: [
			{ displayName: 'Search', name: 'q', type: 'string', default: '', description: 'Name, company or part of a number', routing: query('q') },
			{ displayName: 'Mobile', name: 'mobile', type: 'string', default: '', description: 'Exact mobile number', routing: query('mobile') },
			UPDATED_AFTER,
		],
	},
];
