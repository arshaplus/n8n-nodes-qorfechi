import type { INodeProperties } from 'n8n-workflow';
import { body, idField, listOperation, lookup, operation, operationField, pagingFields, query, show, UPDATED_AFTER } from '../helpers';

/**
 * Bookings, support tickets and the portal's notification center (approved SMS, Bale and Telegram templates)
 */

const BOOKING = 'booking';
const TICKET = 'ticket';
const NOTIFICATION = 'notification';

const BOOKING_STATUS = [
	{ name: 'Arrived', value: 'arrived' },
	{ name: 'Cancelled', value: 'cancelled' },
	{ name: 'Completed', value: 'completed' },
	{ name: 'Confirmed', value: 'confirmed' },
	{ name: 'Held', value: 'held' },
	{ name: 'No Show', value: 'no_show' },
	{ name: 'Pending', value: 'pending' },
	{ name: 'Rejected', value: 'rejected' },
];

export const bookingProperties: INodeProperties[] = [
	operationField(
		BOOKING,
		[
			operation('Get', 'get', 'Get a booking', 'Get one booking with its time, service and customer', 'GET', '=/booking/bookings/{{ $parameter.bookingId }}'),
			listOperation('Get Many', 'Get many bookings', 'List bookings, such as tomorrow\'s', '/booking/bookings'),
			operation('Update', 'update', 'Update a booking', 'Confirm, cancel or mark a booking, or add its meeting link', 'PATCH', '=/booking/bookings/{{ $parameter.bookingId }}'),
		],
		'getAll',
	),
	idField(BOOKING, ['get', 'update'], 'bookingId', 'Booking ID', 'ID of the booking'),
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(BOOKING, ['update']),
		options: [
			{ displayName: 'Address', name: 'address', type: 'string', default: '', routing: body('address') },
			{ displayName: 'Meeting Link', name: 'meeting_link', type: 'string', default: '', routing: body('meeting_link') },
			{ displayName: 'Notify Customer', name: 'notify', type: 'boolean', default: true, description: 'Whether the customer gets a message about the change', routing: body('notify') },
			{ displayName: 'Reason', name: 'reason', type: 'string', default: '', description: 'Why it was cancelled or rejected; the customer sees it', routing: body('reason') },
			{ displayName: 'Session Note', name: 'session_note', type: 'string', typeOptions: { rows: 3 }, default: '', routing: body('session_note') },
			{ displayName: 'Status', name: 'status', type: 'options', options: BOOKING_STATUS, default: 'confirmed', routing: body('status') },
		],
	},
	...pagingFields(BOOKING),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(BOOKING, ['getAll']),
		options: [
			{ displayName: 'Code', name: 'code', type: 'string', default: '', description: 'The booking code the customer has', routing: query('code') },
			{ displayName: 'Provider ID', name: 'provider_id', type: 'number', default: 0, routing: query('provider_id') },
			{ displayName: 'Service ID', name: 'service_id', type: 'number', default: 0, routing: query('service_id') },
			{ displayName: 'Starts After', name: 'starts_after', type: 'dateTime', default: '', routing: query('starts_after') },
			{ displayName: 'Starts Before', name: 'starts_before', type: 'dateTime', default: '', routing: query('starts_before') },
			{ displayName: 'Status', name: 'status', type: 'options', options: BOOKING_STATUS, default: 'confirmed', routing: query('status') },
			UPDATED_AFTER,
		],
	},
];

const TICKET_STAGES = [
	{ name: 'Closed', value: 'CLOSED' },
	{ name: 'In Progress', value: 'IN_PROGRESS' },
	{ name: 'New', value: 'NEW' },
	{ name: 'On Hold', value: 'ON_HOLD' },
	{ name: 'Planned', value: 'PLANNED' },
	{ name: 'Resolved', value: 'RESOLVED' },
	{ name: 'Triage', value: 'TRIAGE' },
	{ name: 'Waiting for Customer', value: 'WAITING_CUSTOMER' },
];

export const ticketProperties: INodeProperties[] = [
	operationField(
		TICKET,
		[
			operation('Create', 'create', 'Create a ticket', 'Open a support ticket for a customer', 'POST', '/support/tickets'),
			operation('Get', 'get', 'Get a ticket', 'Get one ticket', 'GET', '=/support/tickets/{{ $parameter.ticketId }}'),
			listOperation('Get Many', 'Get many tickets', 'List tickets, such as the open ones', '/support/tickets'),
			operation('Update', 'update', 'Update a ticket', 'Move its stage, close it or give it to someone', 'PATCH', '=/support/tickets/{{ $parameter.ticketId }}'),
			operation('Add Message', 'addMessage', 'Add a message to a ticket', 'Reply on a ticket as the support team', 'POST', '=/support/tickets/{{ $parameter.ticketId }}/messages'),
		],
		'create',
	),
	idField(TICKET, ['get', 'update', 'addMessage'], 'ticketId', 'Ticket ID', 'ID of the ticket'),
	{
		displayName: 'Subject',
		name: 'subject',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show(TICKET, ['create']),
		routing: body('subject'),
	},
	{
		displayName: 'Customer ID',
		name: 'customer_id',
		type: 'number',
		required: true,
		default: 0,
		description: 'The portal user the ticket is for',
		displayOptions: show(TICKET, ['create']),
		routing: body('customer_id'),
	},
	{
		displayName: 'Message',
		name: 'message',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		displayOptions: show(TICKET, ['create']),
		routing: body('message'),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(TICKET, ['create']),
		options: [
			{ displayName: 'Stage', name: 'stage', type: 'options', options: TICKET_STAGES, default: 'NEW', routing: body('stage') },
			{ displayName: 'Assignee ID', name: 'assignee_id', type: 'number', default: 0, description: 'The operator in charge', routing: body('assignee_id') },
		],
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(TICKET, ['update']),
		options: [
			{ displayName: 'Stage', name: 'stage', type: 'options', options: TICKET_STAGES, default: 'IN_PROGRESS', routing: body('stage') },
			{ displayName: 'Closed', name: 'is_closed', type: 'boolean', default: true, description: 'Whether the ticket is closed', routing: body('is_closed') },
			{ displayName: 'Assignee ID', name: 'assignee_id', type: 'number', default: 0, routing: body('assignee_id') },
			{ displayName: 'Subject', name: 'subject', type: 'string', default: '', routing: body('subject') },
		],
	},
	{
		displayName: 'Message',
		name: 'text',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		displayOptions: show(TICKET, ['addMessage']),
		routing: body('text'),
	},
	{
		displayName: 'Stage After Sending',
		name: 'after_stage',
		type: 'options',
		options: [
			{ name: 'In Progress', value: 'IN_PROGRESS' },
			{ name: 'Keep As It Is', value: '' },
			{ name: 'Planned', value: 'PLANNED' },
			{ name: 'Resolved', value: 'RESOLVED' },
			{ name: 'Waiting for Customer', value: 'WAITING_CUSTOMER' },
		],
		default: '',
		displayOptions: show(TICKET, ['addMessage']),
		routing: body('after_stage', '={{ $value || undefined }}'),
	},
	...pagingFields(TICKET),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(TICKET, ['getAll']),
		options: [
			{ displayName: 'Assignee ID', name: 'assignee_id', type: 'number', default: 0, routing: query('assignee_id') },
			{ displayName: 'Closed', name: 'is_closed', type: 'boolean', default: false, description: 'Whether to list only closed (on) or open (off) tickets', routing: query('is_closed', '={{ $value ? "true" : "false" }}') },
			{ displayName: 'Customer ID', name: 'customer_id', type: 'number', default: 0, routing: query('customer_id') },
			{ displayName: 'Last Message After', name: 'last_message_after', type: 'dateTime', default: '', routing: query('last_message_after') },
			{ displayName: 'Stage', name: 'stage', type: 'options', options: TICKET_STAGES, default: 'NEW', routing: query('stage') },
			UPDATED_AFTER,
		],
	},
];

// The templates list is not paged (no limit parameter)
const template = lookup('/notification-templates', '={{ $responseItem.title }}', '={{ $responseItem.key }}', {}, false);

export const notificationProperties: INodeProperties[] = [
	operationField(
		NOTIFICATION,
		[
			operation('Send', 'send', 'Send a notification', 'Send an approved template by SMS, Bale or Telegram', 'POST', '/notifications'),
			operation('Get', 'get', 'Get a notification', 'See whether a notification reached each recipient', 'GET', '=/notifications/{{ $parameter.notificationId }}'),
		],
		'send',
	),
	idField(NOTIFICATION, ['get'], 'notificationId', 'Notification ID', 'ID the send answered with'),
	{
		displayName: 'Template Name or ID',
		name: 'template',
		type: 'options',
		typeOptions: { loadOptions: template },
		required: true,
		default: '',
		description:
			'An approved template of the portal\'s «SMS templates» with an API name. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		displayOptions: show(NOTIFICATION, ['send']),
		routing: body('template'),
	},
	{
		displayName: 'Recipients',
		name: 'recipients',
		type: 'string',
		required: true,
		default: '',
		placeholder: '09121234567, 09351234567',
		description: 'Mobile numbers, separated by commas or new lines; repeats are sent once',
		displayOptions: show(NOTIFICATION, ['send']),
		routing: body('recipients', '={{ String($value).split(/[,\\n]/).map(phone => phone.trim()).filter(Boolean) }}'),
	},
	{
		displayName: 'Channels',
		name: 'channels',
		type: 'multiOptions',
		options: [
			{ name: 'SMS', value: 'sms' },
			{ name: 'Bale', value: 'bale' },
			{ name: 'Telegram', value: 'telegram' },
		],
		required: true,
		default: ['sms'],
		displayOptions: show(NOTIFICATION, ['send']),
		routing: body('channels'),
	},
	{
		displayName: 'Variables',
		name: 'variables',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		placeholder: 'Add Variable',
		default: {},
		description: 'Values of the template\'s variables, by their API name or number (1 to 4)',
		displayOptions: show(NOTIFICATION, ['send']),
		options: [
			{
				displayName: 'Variable',
				name: 'variable',
				values: [
					{ displayName: 'Name', name: 'name', type: 'string', default: '', placeholder: 'customer_name' },
					{ displayName: 'Value', name: 'value', type: 'string', default: '' },
				],
			},
		],
		routing: body('variables', '={{ Object.fromEntries(($value.variable || []).filter(row => row.name).map(row => [row.name, row.value])) }}'),
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: show(NOTIFICATION, ['send']),
		options: [
			{
				displayName: 'Routing',
				name: 'routing',
				type: 'options',
				options: [
					{ name: 'All Channels', value: 'all', description: 'Send on every chosen channel' },
					{ name: 'Fallback', value: 'fallback', description: 'Try the channels in order; the next one only when the previous did not reach' },
				],
				default: 'all',
				routing: body('routing'),
			},
			{ displayName: 'Send At', name: 'send_at', type: 'dateTime', default: '', description: 'Up to 7 days ahead; empty sends now', routing: body('send_at') },
			{ displayName: 'External ID', name: 'external_id', type: 'string', default: '', description: 'Your own key, such as an invoice number, to find it later', routing: body('external_id') },
		],
	},
];
