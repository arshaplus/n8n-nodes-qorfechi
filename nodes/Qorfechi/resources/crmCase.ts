import type { INodeProperties } from 'n8n-workflow';
import {
	body,
	idField,
	listOperation,
	lookup,
	operation,
	operationField,
	pagingFields,
	PRIORITY_OPTIONS,
	query,
	SEARCH,
	show,
	UPDATED_AFTER,
} from '../helpers';

const R = 'crmCase';

const stage = lookup('/crm/pipeline-stages', '={{ $responseItem.pipeline_title }} → {{ $responseItem.title }}');
const lostReason = lookup('/crm/lost-reasons', '={{ $responseItem.title }}', '={{ $responseItem.title }}', { is_active: 'true' });

/**
 * Fields a card takes on create and update; the stage carries its pipeline, so no separate pipeline is asked
 */
const cardFields = (forUpdate: boolean): INodeProperties[] => [
	...(forUpdate
		? [
				{
					displayName: 'Title',
					name: 'title',
					type: 'string' as const,
					default: '',
					routing: body('title'),
				},
				{
					displayName: 'Stage Name or ID',
					name: 'stage_id',
					type: 'options' as const,
					typeOptions: { loadOptions: stage },
					default: '',
					description:
						'Moves the card. A stage the pipeline locks answers with the reason. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
					routing: body('stage_id', '={{ Number($value) }}'),
				},
			]
		: []),
	{
		displayName: 'Outcome',
		name: 'outcome',
		type: 'options',
		options: [
			{ name: 'Open', value: 'open' },
			{ name: 'Won', value: 'won' },
			{ name: 'Lost', value: 'lost' },
		],
		default: 'open',
		description: 'Closing a card as lost needs a lost reason',
		routing: body('outcome'),
	},
	{
		displayName: 'Lost Reason Name or ID',
		name: 'lost_reason',
		type: 'options',
		typeOptions: { loadOptions: lostReason },
		default: '',
		description:
			'Why the card was lost, from the portal\'s list. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		routing: body('lost_reason'),
	},
	{
		displayName: 'Contact ID',
		name: 'contact_id',
		type: 'number',
		default: 0,
		description: 'The contact the card is about',
		routing: body('contact_id'),
	},
	{
		displayName: 'Amount',
		name: 'amount',
		type: 'number',
		default: 0,
		description: 'Expected deal amount, in the portal\'s currency',
		routing: body('amount'),
	},
	{
		displayName: 'Priority',
		name: 'priority',
		type: 'options',
		options: PRIORITY_OPTIONS,
		default: 1,
		routing: body('priority'),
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
		displayName: 'Owner ID',
		name: 'owner_id',
		type: 'number',
		default: 0,
		description: 'The salesperson in charge; giving a card to someone else needs the scope crm.cases:assign',
		routing: body('owner_id'),
	},
];

export const crmCaseProperties: INodeProperties[] = [
	operationField(
		R,
		[
			operation('Create', 'create', 'Create a CRM card', 'Make a lead or card in a pipeline stage', 'POST', '/crm/cases'),
			operation('Get', 'get', 'Get a CRM card', 'Get one card with its stage and contact name', 'GET', '=/crm/cases/{{ $parameter.caseId }}'),
			listOperation('Get Many', 'Get many CRM cards', 'List cards with filters', '/crm/cases'),
			operation('Update', 'update', 'Update a CRM card', 'Move the stage, close as won or lost, or edit', 'PATCH', '=/crm/cases/{{ $parameter.caseId }}'),
		],
		'create',
	),

	idField(R, ['get', 'update'], 'caseId', 'Card ID', 'ID of the CRM card'),

	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'Website lead: kitchen cabinets',
		displayOptions: show(R, ['create']),
		routing: body('title'),
	},
	{
		displayName: 'Stage Name or ID',
		name: 'stage_id',
		type: 'options',
		typeOptions: { loadOptions: stage },
		required: true,
		default: '',
		description:
			'Pipeline stage the card starts in. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		displayOptions: show(R, ['create']),
		routing: body('stage_id', '={{ Number($value) }}'),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(R, ['create']),
		options: cardFields(false).filter((field) => field.name !== 'outcome' && field.name !== 'lost_reason'),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(R, ['update']),
		options: cardFields(true),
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
			{
				displayName: 'Contact ID',
				name: 'contact_id',
				type: 'number',
				default: 0,
				routing: query('contact_id'),
			},
			{
				displayName: 'Created After',
				name: 'created_after',
				type: 'dateTime',
				default: '',
				routing: query('created_after'),
			},
			{
				displayName: 'Outcome',
				name: 'outcome',
				type: 'options',
				options: [
					{ name: 'Open', value: 'open' },
					{ name: 'Won', value: 'won' },
					{ name: 'Lost', value: 'lost' },
				],
				default: 'open',
				routing: query('outcome'),
			},
			{
				displayName: 'Owner ID',
				name: 'owner_id',
				type: 'number',
				default: 0,
				routing: query('owner_id'),
			},
			SEARCH,
			{
				displayName: 'Sort',
				name: 'sort',
				type: 'options',
				options: [
					{ name: 'Newest First', value: '-created_at' },
					{ name: 'Recently Changed First', value: '-updated_at' },
					{ name: 'Recently Moved First', value: '-stage_changed_at' },
					{ name: 'Largest Amount First', value: '-amount' },
				],
				default: '-created_at',
				routing: query('sort'),
			},
			{
				displayName: 'Stage Name or ID',
				name: 'stage_id',
				type: 'options',
				typeOptions: { loadOptions: stage },
				default: '',
				description:
					'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
				routing: query('stage_id'),
			},
			UPDATED_AFTER,
		],
	},
];
