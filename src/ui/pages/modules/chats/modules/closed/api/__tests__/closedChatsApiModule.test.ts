import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockSearchLeft = vi.fn();

vi.mock('../../../../../../../../features/chats/api/chatSdk', () => ({
	threadsService: {
		searchLeft: (...args: unknown[]) => mockSearchLeft(...args),
	},
}));

const mockContactsGetList = vi.fn();

vi.mock('@webitel/api-services/api', () => ({
	ContactsAPI: {
		getList: (...args: unknown[]) => mockContactsGetList(...args),
	},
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

// a left thread as the SDK gives it: `id` is the thread, `membershipId` the
// agent's membership period
const period = (overrides: Record<string, unknown> = {}) => ({
	id: 'thread-1',
	membershipId: 'period-1',
	createdAt: String(JOINED_AT),
	updatedAt: String(LEFT_AT),
	members: [
		member({
			sub: 'bot',
			iss: 'bot',
			name: 'Bot',
			isBot: true,
		}),
		member({
			sub: 'agent',
			iss: 'webitel',
			name: 'Agent',
		}),
		client,
	],
	lastMsg: {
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

const respond = ({
	items = [],
	next = false,
}: {
	items?: Record<string, unknown>[];
	next?: boolean;
}) =>
	mockSearchLeft.mockResolvedValue({
		items,
		next,
	});

// the CRM contacts the agent may see, as ContactsAPI returns them
const respondContacts = (items: Record<string, unknown>[]) =>
	mockContactsGetList.mockResolvedValue({
		items,
		next: false,
	});

const getList = (params: Record<string, unknown> = {}) =>
	closedChatsApiModule.getList(params);

const requestParams = () => mockSearchLeft.mock.calls[0][0];

describe('closedChatsApiModule.getList', () => {
	beforeEach(() => {
		mockSearchLeft.mockReset();
		mockContactsGetList.mockReset();
		respond({
			items: [],
		});
		respondContacts([]);
	});

	it('passes page and size, oldest first by default', async () => {
		await getList({
			page: 2,
			size: 20,
		});

		expect(requestParams()).toEqual({
			page: 2,
			size: 20,
			q: undefined,
			qScope: 'THREAD_SEARCH_QUERY_SCOPE_COUNTERPARTS',
			sort: '+created_at',
		});
	});

	// by Name only: not the thread's subject or the agent's own name
	it('searches among the counterparts only', async () => {
		await getList({
			search: 'john',
		});

		expect(requestParams()).toMatchObject({
			q: 'john',
			qScope: 'THREAD_SEARCH_QUERY_SCOPE_COUNTERPARTS',
		});
	});

	it('sends no search text for an empty search', async () => {
		await getList({
			search: '',
		});

		expect(requestParams().q).toBeUndefined();
	});

	it.each([
		'+name',
		'-name',
		'+queue_name',
		'-queue_name',
		'+channel_name',
		'-channel_name',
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
	it.each([
		[
			'+started_at',
			'+created_at',
		],
		[
			'-started_at',
			'-created_at',
		],
		[
			'+ended_at',
			'+updated_at',
		],
		[
			'-ended_at',
			'-updated_at',
		],
	])('sorts the %s column by %s, the key the endpoint takes', async (sort, key) => {
		await getList({
			sort,
		});

		expect(requestParams().sort).toBe(key);
	});

	it('sorts by the start, oldest first, for a sort the endpoint does not take', async () => {
		await getList({
			sort: '+username',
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
					membershipId: 'period-2',
				}),
			],
		});

		const { items } = await getList();

		expect(
			items.map(({ id, thread }) => [
				id,
				thread.id,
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

	it('keeps the thread itself for the card to open', async () => {
		const leftThread = period();
		respond({
			items: [
				leftThread,
			],
		});

		expect((await getList()).items[0]?.thread).toBe(leftThread);
	});

	it('names the row after the CRM contact picked for the thread', async () => {
		respond({
			items: [
				period({
					crmContactId: 'contact-7',
				}),
			],
		});
		respondContacts([
			{
				id: 'contact-7',
				name: {
					commonName: 'John Smith',
				},
			},
		]);

		const { items } = await getList();

		expect(items[0].name).toBe('John Smith');
	});

	// the contacts request leaves out a contact the agent may not see
	it('keeps the messenger name when the CRM contact did not come back', async () => {
		respond({
			items: [
				period({
					crmContactId: 'contact-7',
				}),
			],
		});

		const { items } = await getList();

		expect(mockContactsGetList).toHaveBeenCalledOnce();
		expect(items[0].name).toBe('John Doe');
	});

	// api-services notifies the failure itself
	it('still lists the chats when the contacts request fails', async () => {
		respond({
			items: [
				period({
					crmContactId: 'contact-7',
				}),
			],
		});
		mockContactsGetList.mockRejectedValue(new Error('Network Error'));

		const { items } = await getList();

		expect(mockContactsGetList).toHaveBeenCalledOnce();
		expect(items[0]).toMatchObject({
			id: 'period-1',
			name: 'John Doe',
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

	// an internal thread, without a channel, has no client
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

	it('leaves the message empty when the period has only system messages', async () => {
		respond({
			items: [
				period({
					lastMsg: {
						type: 4,
						body: 'Member removed',
					},
				}),
			],
		});

		const { items } = await getList();

		expect(items[0].message).toBe('');
	});

	it('leaves the message empty when the last one was deleted', async () => {
		respond({
			items: [
				period({
					lastMsg: {
						type: 1,
						body: 'Hello',
						deleted: true,
					},
				}),
			],
		});

		const { items } = await getList();

		expect(items[0].message).toBe('');
	});

	it('leaves the times empty when the period has no bounds', async () => {
		respond({
			items: [
				period({
					createdAt: undefined,
					updatedAt: undefined,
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

		const [row] = (await getList()).items;

		expect(row).toMatchObject({
			source: '',
			queue: '',
		});
		expect(row?.sourceType).toBeUndefined();
	});

	it('keys the row by the thread when the backend sends no period', async () => {
		respond({
			items: [
				period({
					membershipId: undefined,
				}),
			],
		});

		expect((await getList()).items[0]?.id).toBe('thread-1');
	});

	it('returns next from the response', async () => {
		respond({
			items: [],
			next: true,
		});

		expect((await getList()).next).toBe(true);
	});

	it('rethrows a request error', async () => {
		const error = new Error('Network Error');
		mockSearchLeft.mockRejectedValue(error);

		await expect(getList()).rejects.toBe(error);
	});
});
