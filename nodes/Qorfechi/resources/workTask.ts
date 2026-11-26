import type { INodeProperties } from 'n8n-workflow';
import { body, idField, listOperation, lookup, operation, operationField, pagingFields, PRIORITY_OPTIONS, query, show, UPDATED_AFTER } from '../helpers';

const R = 'workTask';

const project = lookup('/work/projects', '={{ $responseItem.team_title || ("Project #" + $responseItem.id) }}', '={{ $responseItem.id }}', { is_completed: 'false' });
const member = lookup('/work/team-members', '={{ $responseItem.name }}', '={{ $responseItem.id }}', { project_id: '={{ $parameter.projectId }}' });
const anyMember = lookup('/work/team-members', '={{ $responseItem.name }}');

const STATUS_HINT =
	'Column of the project\'s board. The usual ones are below; a project with its own columns takes their keys through an expression. Done means the task is finished.';

const STATUS_OPTIONS = [
	{ name: 'Backlog', value: 'BACKLOG' },
	{ name: 'To Do', value: 'TODO' },
	{ name: 'Doing', value: 'DOING' },
	{ name: 'Review', value: 'REVIEW' },
	{ name: 'Done', value: 'DONE' },
];

const taskFields = (assignee: typeof member): INodeProperties[] => [
	{ displayName: 'Description', name: 'description', type: 'string', typeOptions: { rows: 4 }, default: '', routing: body('description') },
	{
		displayName: 'Assignee Name or ID',
		name: 'assignee_id',
		type: 'options',
		typeOptions: { loadOptions: assignee, loadOptionsDependsOn: ['projectId'] },
		default: '',
		description:
			'Who does it; they get a notification. Needs the scope work.tasks:assign. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		routing: body('assignee_id', '={{ Number($value) }}'),
	},
	{ displayName: 'Status', name: 'status', type: 'options', options: STATUS_OPTIONS, default: 'TODO', description: STATUS_HINT, routing: body('status') },
	{ displayName: 'Priority', name: 'priority', type: 'options', options: PRIORITY_OPTIONS, default: 1, routing: body('priority') },
	{ displayName: 'Start At', name: 'start_at', type: 'dateTime', default: '', routing: body('start_at') },
	{ displayName: 'Due At', name: 'due_at', type: 'dateTime', default: '', routing: body('due_at') },
	{ displayName: 'Estimate (Minutes)', name: 'estimate_minutes', type: 'number', default: 60, routing: body('estimate_minutes') },
	{ displayName: 'Parent Task ID', name: 'parent_id', type: 'number', default: 0, description: 'Makes it a subtask', routing: body('parent_id') },
];

export const workTaskProperties: INodeProperties[] = [
	operationField(
		R,
		[
			operation('Create', 'create', 'Create a task', 'Add a task to a project; give an External ID so a retried run never makes it twice', 'POST', '/work/tasks'),
			operation('Get', 'get', 'Get a task', 'Get one task with its checklist, result and status', 'GET', '=/work/tasks/{{ $parameter.taskId }}'),
			listOperation('Get Many', 'Get many tasks', 'List tasks, such as someone\'s open or overdue ones', '/work/tasks'),
			operation('Update', 'update', 'Update a task', 'Move it on the board, give it to someone, report its result or edit it', 'PATCH', '=/work/tasks/{{ $parameter.taskId }}'),
			operation('Add Comment', 'addComment', 'Add a comment to a task', 'Write a comment the team sees on the task', 'POST', '=/work/tasks/{{ $parameter.taskId }}/comments'),
			{
				...listOperation('Get Comments', 'Get comments of a task', 'List a task\'s comments', '=/work/tasks/{{ $parameter.taskId }}/comments'),
				value: 'getComments',
			},
		],
		'create',
	),

	{
		displayName: 'Project Name or ID',
		name: 'projectId',
		type: 'options',
		typeOptions: { loadOptions: project },
		required: true,
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		displayOptions: show(R, ['create']),
		routing: body('project_id', '={{ Number($value) }}'),
	},
	idField(R, ['get', 'update', 'addComment', 'getComments'], 'taskId', 'Task ID', 'ID of the task'),

	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'Call the new lead',
		displayOptions: show(R, ['create']),
		routing: body('title'),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(R, ['create']),
		options: [
			...taskFields(member),
			{
				displayName: 'External ID',
				name: 'external_id',
				type: 'string',
				default: '',
				placeholder: 'lead-42',
				description: 'Your own unique key; the same key in the same project never makes a second task (it answers 409 with the first one)',
				routing: body('external_id'),
			},
			{
				displayName: 'Source',
				name: 'source',
				type: 'string',
				default: 'n8n',
				description: 'Shown on the task so the team knows where it came from',
				routing: body('source'),
			},
		],
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(R, ['update']),
		options: [
			{ displayName: 'Title', name: 'title', type: 'string', default: '', routing: body('title') },
			...taskFields(anyMember),
			{
				displayName: 'Status Reason',
				name: 'status_reason',
				type: 'string',
				default: '',
				description: 'Why the status changed; saved as a comment',
				routing: body('status_reason'),
			},
			{
				displayName: 'Result Summary',
				name: 'result_summary',
				type: 'string',
				typeOptions: { rows: 4 },
				default: '',
				description: 'What was done; saved on the task and as a comment',
				routing: body('result.summary'),
			},
		],
	},
	{
		displayName: 'Comment',
		name: 'text',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		displayOptions: show(R, ['addComment']),
		routing: body('text'),
	},

	...pagingFields(R).map((field) => ({ ...field, displayOptions: { show: { ...field.displayOptions?.show, operation: ['getAll', 'getComments'] } } })),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(R, ['getAll']),
		options: [
			{
				displayName: 'Assignee ID',
				name: 'assignee_id',
				type: 'string',
				default: '',
				placeholder: 'me',
				description: 'A person\'s ID, or me for the key\'s own user',
				routing: query('assignee_id'),
			},
			{ displayName: 'Commented After', name: 'commented_after', type: 'dateTime', default: '', description: 'Tasks someone commented on after this time', routing: query('commented_after') },
			{ displayName: 'Completed After', name: 'completed_after', type: 'dateTime', default: '', routing: query('completed_after') },
			{ displayName: 'Done', name: 'is_done', type: 'boolean', default: false, description: 'Whether to list only finished (on) or open (off) tasks', routing: query('is_done', '={{ $value ? "true" : "false" }}') },
			{ displayName: 'Due Before', name: 'due_before', type: 'dateTime', default: '', routing: query('due_before') },
			{ displayName: 'External ID', name: 'external_id', type: 'string', default: '', routing: query('external_id') },
			{ displayName: 'Overdue', name: 'is_overdue', type: 'boolean', default: true, description: 'Whether to list only tasks past their due time', routing: query('is_overdue', '={{ $value ? "true" : "false" }}') },
			{
				displayName: 'Project Name or ID',
				name: 'project_id',
				type: 'options',
				typeOptions: { loadOptions: project },
				default: '',
				description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
				routing: query('project_id'),
			},
			{
				displayName: 'Sort',
				name: 'sort',
				type: 'options',
				options: [
					{ name: 'Soonest Due First', value: 'due_at' },
					{ name: 'Highest Priority First', value: '-priority' },
					{ name: 'Newest First', value: '-created_at' },
					{ name: 'Recently Changed First', value: '-updated_at' },
				],
				default: 'due_at',
				routing: query('sort'),
			},
			{ displayName: 'Status', name: 'status', type: 'options', options: STATUS_OPTIONS, default: 'TODO', routing: query('status') },
			UPDATED_AFTER,
		],
	},
];
