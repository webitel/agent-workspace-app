import { describe, expect, it } from 'vitest';

import { toTransferAgentRows } from '../toTransferAgentRows';

describe('toTransferAgentRows', () => {
	it('maps the name, the team, the status and the user of an agent', () => {
		expect(
			toTransferAgentRows([
				{
					id: '7',
					name: 'John Doe',
					status: 'online',
					team: {
						name: 'Support',
					},
					userPresenceStatus: {
						status: 'sip',
					},
					user: {
						id: '42',
					},
				},
			]),
		).toEqual([
			{
				id: '7',
				name: 'John Doe',
				teamName: 'Support',
				status: 'online',
				userId: '42',
			},
		]);
	});

	it('keeps a row for an agent without a name, a team, a status or a user', () => {
		expect(
			toTransferAgentRows([
				{
					id: '7',
				},
			]),
		).toEqual([
			{
				id: '7',
				name: '',
				teamName: undefined,
				status: undefined,
				userId: undefined,
			},
		]);
	});

	it('leaves out an agent without an id', () => {
		expect(
			toTransferAgentRows([
				{
					name: 'John Doe',
				},
				{
					id: '7',
					name: 'Jane Roe',
				},
			]),
		).toEqual([
			{
				id: '7',
				name: 'Jane Roe',
				teamName: undefined,
				status: undefined,
				userId: undefined,
			},
		]);
	});
});
