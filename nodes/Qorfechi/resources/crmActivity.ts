import type { INodeProperties } from 'n8n-workflow';
import { body, idField, listOperation, lookup, operation, operationField, pagingFields, query, show, UPDATED_AFTER } from '../helpers';

const R = 'crmActivity';

const activityType = lookup('/crm/activity-types', '={{ $responseItem.title }}');

const sharedFields: INodeProperties[] = [
	{
		displayName: 'Activity Type Name or ID',
		name: 'activity_type_id',
		type: 'options',
		typeOptions: { loadOptions: activityType },
		default: '',
		description:
			'Call, meeting, message… from the portal\'s list. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		routing: body('activity_type_id', '={{ Number($value) }}'),
	},
	{
		displayName: 'Card ID',
		name: 'case_id',
		type: 'number',
		default: 0,
		description: 'The CRM card this activity belongs to',
		routing: body('case_id'),
	},
	{
		displayName: 'Contact ID',
		name: 'contact_id',
		type: 'number',
		default: 0,
		routing: body('contact_id'),
	},
	{
		displayName: 'Description',
		name: 'description',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		routing: body('description'),
	},
	{
		displayName: 'Duration (Minutes)',
		name: 'duration',
		type: 'number',
		default: 15,
		routing: body('duration'),
	},
	{
		displayName: 'Owner ID',
		name: 'owner_id',
		type: 'number',
		default: 0,
		description: 'The salesperson who does it',
		routing: body('owner_id'),
	},
];

const doneFields: INodeProperties[] = [
	{
		displayName: 'Done',
		name: 'is_done',
		type: 'boolean',
		default: true,
		description: 'Whether the activity is done',
		routing: body('is_done'),
	},
	{
		displayName: 'Outcome',
		name: 'outcome',
		type: 'string',
		default: '',
		placeholder: 'answered',
		description: 'Result key of the activity type, such as answered or no_answer',
		routing: body('outcome'),
	},
	{
		displayName: 'Result Note',
		name: 'result_note',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		routing: body('result_note'),
	},
	{
		displayName: 'Next Follow-Up At',
		name: 'next_follow_up_at',
		type: 'dateTime',
		default: '',
		description: 'Makes the next follow-up of the same card at this time',
		routing: body('next_follow_up_at'),
	},
];

export const crmActivityProperties: INodeProperties[] = [
	operationField(
		R,
		[
			operation('Create', 'create', 'Create a CRM activity', 'Plan a call, meeting or follow-up', 'POST', '/crm/activities'),
			operation('Get', 'get', 'Get a CRM activity', 'Get one activity', 'GET', '=/crm/activities/{{ $parameter.activityId }}'),
			listOperation('Get Many', 'Get many CRM activities', 'List activities, such as today\'s follow-ups', '/crm/activities'),
			operation('Update', 'update', 'Update a CRM activity', 'Mark done with its result and the next follow-up, or edit', 'PATCH', '=/crm/activities/{{ $parameter.activityId }}'),
		],
		'create',
	),

	idField(R, ['get', 'update'], 'activityId', 'Activity ID', 'ID of the CRM activity'),

	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'Call back about the quote',
		displayOptions: show(R, ['create']),
		routing: body('title'),
	},
	{
		displayName: 'Due At',
		name: 'due_at',
		type: 'dateTime',
		required: true,
		default: '',
		description: 'When it should be done',
		displayOptions: show(R, ['create']),
		routing: body('due_at'),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(R, ['create']),
		options: [...sharedFields, doneFields[0]],
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(R, ['update']),
		options: [
			...doneFields,
			{ displayName: 'Title', name: 'title', type: 'string', default: '', routing: body('title') },
			{ displayName: 'Due At', name: 'due_at', type: 'dateTime', default: '', routing: body('due_at') },
			...sharedFields,
		],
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
			{ displayName: 'Card ID', name: 'case_id', type: 'number', default: 0, routing: query('case_id') },
			{ displayName: 'Contact ID', name: 'contact_id', type: 'number', default: 0, routing: query('contact_id') },
			{ displayName: 'Done', name: 'is_done', type: 'boolean', default: false, description: 'Whether to list only done (on) or open (off) activities', routing: query('is_done', '={{ $value ? "true" : "false" }}') },
			{ displayName: 'Due After', name: 'due_after', type: 'dateTime', default: '', routing: query('due_after') },
			{ displayName: 'Due Before', name: 'due_before', type: 'dateTime', default: '', routing: query('due_before') },
			{ displayName: 'Owner ID', name: 'owner_id', type: 'number', default: 0, routing: query('owner_id') },
			{
				displayName: 'Sort',
				name: 'sort',
				type: 'options',
				options: [
					{ name: 'Soonest Due First', value: 'due_at' },
					{ name: 'Newest First', value: '-created_at' },
					{ name: 'Recently Changed First', value: '-updated_at' },
				],
				default: 'due_at',
				routing: query('sort'),
			},
			UPDATED_AFTER,
		],
	},
];
