import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';
import { blogCategoryProperties, blogCommentProperties, blogPostProperties } from './resources/blog';
import { bookingProperties, notificationProperties, ticketProperties } from './resources/services';
import { invoiceProperties, orderProperties, productProperties } from './resources/commerce';
import { crmActivityProperties } from './resources/crmActivity';
import { crmCaseProperties } from './resources/crmCase';
import { crmContactProperties } from './resources/crmContact';
import { workTaskProperties } from './resources/workTask';
import { loadOptions } from './options';

export class Qorfechi implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Qorfechi',
		name: 'qorfechi',
		icon: { light: 'file:qorfechi.svg', dark: 'file:qorfechi.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{ $parameter.operation + ": " + $parameter.resource }}',
		description: 'Work with your Qorfechi portal: CRM, tasks, orders, products, blog, bookings, tickets and notifications',
		defaults: { name: 'Qorfechi' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'qorfechiApi', required: true }],
		requestDefaults: {
			baseURL: '={{ $credentials.portalUrl.replace(/\\/+$/, "") }}/api/v1',
			headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Blog Category', value: 'blogCategory' },
					{ name: 'Blog Comment', value: 'blogComment' },
					{ name: 'Blog Post', value: 'blogPost' },
					{ name: 'Booking', value: 'booking' },
					{ name: 'CRM Activity', value: 'crmActivity' },
					{ name: 'CRM Card', value: 'crmCase' },
					{ name: 'CRM Contact', value: 'crmContact' },
					{ name: 'Invoice', value: 'invoice' },
					{ name: 'Notification', value: 'notification' },
					{ name: 'Order', value: 'order' },
					{ name: 'Product', value: 'product' },
					{ name: 'Task', value: 'workTask' },
					{ name: 'Ticket', value: 'ticket' },
				],
				default: 'crmCase',
			},
			...crmCaseProperties,
			...crmActivityProperties,
			...crmContactProperties,
			...workTaskProperties,
			...orderProperties,
			...productProperties,
			...invoiceProperties,
			...blogPostProperties,
			...blogCategoryProperties,
			...blogCommentProperties,
			...bookingProperties,
			...ticketProperties,
			...notificationProperties,
		],
	};

	methods = { loadOptions };
}
