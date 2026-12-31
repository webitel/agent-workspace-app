import { describe, expect, it } from 'vitest';

import { toChatTableName } from '../toChatTableName';

const client = {
	name: 'John Doe',
	username: 'john',
	phone: '+12023417842',
};

describe('toChatTableName', () => {
	it('puts the CRM contact before anything the messenger knows', () => {
		expect(
			toChatTableName({
				crmContactName: 'John Smith',
				client,
			}),
		).toBe('John Smith');
	});

	// KNOWN-ISSUE(KI-69): the AC has the username here
	it.each([
		{
			label: 'the messenger name for a contact without a name',
			crmContactName: '',
			client,
			expected: 'John Doe',
		},
		{
			label: 'the username without a messenger name',
			client: {
				...client,
				name: '',
			},
			expected: 'john',
		},
		{
			label: 'the phone when a person cannot read the username',
			client: {
				...client,
				name: '',
				type: 'whatsapp',
				username: '12023417842',
			},
			expected: '+12023417842',
		},
		{
			label: 'nothing without a client',
			client: undefined,
			expected: '',
		},
	])('shows $label', ({ crmContactName, client, expected }) => {
		expect(
			toChatTableName({
				crmContactName,
				client,
			}),
		).toBe(expected);
	});
});
