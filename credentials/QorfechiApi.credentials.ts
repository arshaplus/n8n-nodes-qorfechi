import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class QorfechiApi implements ICredentialType {
	name = 'qorfechiApi';

	displayName = 'Qorfechi API';

	icon: Icon = { light: 'file:../nodes/Qorfechi/qorfechi.svg', dark: 'file:../nodes/Qorfechi/qorfechi.dark.svg' };

	documentationUrl = 'https://github.com/arshaplus/n8n-nodes-qorfechi#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'Portal URL',
			name: 'portalUrl',
			type: 'string',
			default: '',
			placeholder: 'https://shop.example.ir',
			required: true,
			description: 'The address of your portal, without /api',
		},
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'A key from the portal\'s admin panel: Connections and channels → Assistants and automations (pick n8n, role «Automation»), or Connections and channels → API keys. Live keys start with qc_live_, test keys with qc_test_.',
		},
		{
			displayName: 'Response Language',
			name: 'language',
			type: 'options',
			options: [
				{ name: 'Persian', value: 'fa' },
				{ name: 'English', value: 'en' },
			],
			default: 'fa',
			description: 'Language of error messages and titles the portal sends back',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
				'Accept-Language': '={{$credentials.language || "fa"}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.portalUrl.replace(/\\/+$/, "")}}/api/v1',
			url: '/key',
		},
	};
}
