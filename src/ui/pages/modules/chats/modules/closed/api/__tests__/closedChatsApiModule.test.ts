import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockThreadManagementSearchLeft = vi.fn();

vi.mock('@webitel/api-services/gen-wire', () => ({
	getWebitelImApiGatewayV1Threadmanagement: () => ({
		threadManagementSearchLeft: mockThreadManagementSearchLeft,
	}),
}));

import { ChatChannelType } from '../../../../../../../../features/chats/enums/ChatChannelType.enum';
import { closedChatsApiModule } from '../closedChatsApiModule';

const JOINED_AT = 1790947707140;
const LEFT_AT = JOINED_AT + 95_500;

const member = (contact: Record<string, unknown>) => ({
	contact,
});

const client = member({
	sub: 'client',
	iss: 'telegram',
	name: 'John Doe',
	username: 'john',
});

// One membership period, as SearchLeft returns it: `id` is the period,
// `thread_id` the thread. The API responds in snake_case, the module converts
// it with snakeToCamel
const period = (overrides: Record<string, unknown> = {}) => ({
	id: 'period-1',
	thread_id: 'thread-1',
	created_at: String(JOINED_AT),
	updated_at: String(LEFT_AT),
	members: [
		member({
			sub: 'bot',
			iss: 'bot',
			name: 'Bot',
			is_bot: true,
		}),
		member({
			sub: 'agent',
			iss: 'webitel',
			name: 'Agent',
		}),
		client,
	],
	last_msg: {
		type: 1,
		body: 'Hello',
	},
	channel: {
		id: 'gate-1',
		name: 'Support WhatsApp',
		type: 'THREAD_CHANNEL_TYPE_WHATSAPP',
	},
	queue: {
		id: '12',
		name: 'Sales',
	},
	...overrides,
});

const respond = (data: Record<string, unknown>) =>
	mockThreadManagementSearchLeft.mockResolvedValue({
		data,
	});

const getList = (params: Record<string, unknown> = {}) =>
	closedChatsApiModule.getList(params);

const requestParams = () => mockThreadManagementSearchLeft.mock.calls[0][0];

describe('closedChatsApiModule.getList', () => {
	beforeEach(() => {
		mockThreadManagementSearchLeft.mockReset();
		respond({
			items: [],
		});
	});

	it('passes page and size, but no search text', async () => {
		await getList({
			page: 2,
			size: 20,
			search: 'john',
			q: 'john',
		});

		expect(requestParams()).toEqual({
			page: 2,
			size: 20,
			sort: '+created_at',
		});
	});

	it.each([
		'+queue_name',
		'-queue_name',
		'+channel_name',
		'-channel_name',
		'+created_at',
		'-created_at',
		'+updated_at',
		'-updated_at',
		'+duration',
		'-duration',
	])('passes the %s sort', async (sort) => {
		await getList({
			sort,
		});

		expect(requestParams().sort).toBe(sort);
	});

	// the endpoint ignores a key it does not know and falls back to its own
	// order, so the table's default is sent instead
	it('sorts by the start, oldest first, for a sort the endpoint does not take', async () => {
		await getList({
			sort: '+name',
		});

		expect(requestParams().sort).toBe('+created_at');
	});

	it('maps a membership period to a row of its own', async () => {
		respond({
			items: [
				period(),
			],
		});

		const { items } = await getList();

		expect(items[0]).toMatchObject({
			id: 'period-1',
			threadId: 'thread-1',
			name: 'John Doe',
			username: 'john',
			source: 'Support WhatsApp',
			sourceType: ChatChannelType.ThreadChannelTypeWhatsapp,
			queue: 'Sales',
			startedAt: JOINED_AT,
			endedAt: LEFT_AT,
			duration: 95,
			message: 'Hello',
		});
	});

	it('keeps two periods of one thread as two rows', async () => {
		respond({
			items: [
				period(),
				period({
					id: 'period-2',
				}),
			],
		});

		const { items } = await getList();

		expect(
			items.map(({ id, threadId }) => [
				id,
				threadId,
			]),
		).toEqual([
			[
				'period-1',
				'thread-1',
			],
			[
				'period-2',
				'thread-1',
			],
		]);
	});

	it('takes the thread id from the period itself when it has no thread_id', async () => {
		respond({
			items: [
				period({
					thread_id: undefined,
				}),
			],
		});

		const { items } = await getList();

		expect(items[0].threadId).toBe('period-1');
	});

	it('takes the CRM contact picked for the thread', async () => {
		respond({
			items: [
				period({
					crm_contact_id: 'contact-7',
				}),
			],
		});

		const { items } = await getList();

		expect(items[0].crmContactId).toBe('contact-7');
	});

	it('leaves the CRM contact empty when none was picked for the thread', async () => {
		respond({
			items: [
				period({
					crm_contact_id: '',
				}),
			],
		});

		const { items } = await getList();

		expect(items[0].crmContactId).toBeUndefined();
	});

	it('hands the card the thread under its own id, not the period', async () => {
		respond({
			items: [
				period(),
			],
		});

		const { items } = await getList();

		expect(items[0].thread).toMatchObject({
			id: 'thread-1',
		});
	});

	it('falls back to the username when the client has no name', async () => {
		respond({
			items: [
				period({
					members: [
						member({
							sub: 'client',
							username: 'john',
						}),
					],
				}),
			],
		});

		const { items } = await getList();

		expect(items[0].name).toBe('john');
	});

	it('falls back to the phone when the client has neither a name nor a username', async () => {
		respond({
			items: [
				period({
					members: [
						member({
							sub: 'client',
							phone: '+12023417842',
						}),
					],
				}),
			],
		});

		const { items } = await getList();

		expect(items[0].name).toBe('+12023417842');
	});

	// a WhatsApp username is the number without its plus
	it('skips a username a person cannot read for the phone', async () => {
		respond({
			items: [
				period({
					members: [
						member({
							sub: 'client',
							iss: 'whatsapp',
							type: 'whatsapp',
							username: '12023417842',
							phone: '+12023417842',
						}),
					],
				}),
			],
		});

		const { items } = await getList();

		expect(items[0]).toMatchObject({
			name: '+12023417842',
			username: '12023417842',
		});
	});

	// the backend lists only the members who wrote during the period
	it('leaves the name empty when the period has no client among its members', async () => {
		respond({
			items: [
				period({
					members: [
						member({
							sub: 'bot',
							iss: 'bot',
							name: 'Bot',
						}),
					],
				}),
			],
		});

		const { items } = await getList();

		expect(items[0]).toMatchObject({
			name: '',
			username: '',
		});
	});

	it('shows a system last message as it is', async () => {
		respond({
			items: [
				period({
					last_msg: {
						type: 4,
						body: 'Member removed',
					},
				}),
			],
		});

		const { items } = await getList();

		expect(items[0].message).toBe('Member removed');
	});

	it('leaves the times empty when the period has no bounds', async () => {
		respond({
			items: [
				period({
					created_at: undefined,
					updated_at: undefined,
				}),
			],
		});

		const { items } = await getList();

		expect(items[0].startedAt).toBeUndefined();
		expect(items[0].endedAt).toBeUndefined();
		expect(items[0].duration).toBeUndefined();
	});

	it('leaves the source, its type and the queue empty when the period has none', async () => {
		respond({
			items: [
				period({
					channel: undefined,
					queue: undefined,
				}),
			],
		});

		const { items } = await getList();

		expect(items[0]).toMatchObject({
			source: '',
			queue: '',
		});
		expect(items[0].sourceType).toBeUndefined();
	});

	// the card shows these as the backend sent them (the SDK's own thread api
	// skips them too): keys are names the user chose, values are data
	it('keeps the thread variables, keys and values, as the backend sent them', async () => {
		const variables = {
			customer_id: {
				value: '42',
			},
			tags: {
				value: [
					'vip_client',
				],
			},
		};
		respond({
			items: [
				period({
					variables: {
						variables,
					},
				}),
			],
		});

		const { items } = await getList();

		expect(items[0].thread.variables?.variables).toEqual(variables);
	});

	it('returns next from the response', async () => {
		respond({
			items: [],
			next: true,
		});

		expect((await getList()).next).toBe(true);
	});

	it('returns an empty list when the response has no items', async () => {
		respond({});

		expect(await getList()).toEqual({
			items: [],
			next: false,
		});
	});

	it('rethrows a request error', async () => {
		const error = new Error('Network Error');
		mockThreadManagementSearchLeft.mockRejectedValue(error);

		await expect(getList()).rejects.toBe(error);
	});
});
