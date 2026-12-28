import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockSearchLeft = vi.fn();

vi.mock('../../../../../../../../features/chats/api/chatSdk', () => ({
	threadsService: {
		searchLeft: (...args: unknown[]) => mockSearchLeft(...args),
	},
}));

import { ChatChannelType } from '../../../../../../../../features/chats/enums/ChatChannelType.enum';
import { closedChatsApiModule } from '../closedChatsApiModule';

const member = (contact: Record<string, unknown>) => ({
	contact,
});

const client = member({
	sub: 'client',
	iss: 'telegram',
	name: 'John Doe',
	username: 'john',
});

// a left thread as the SDK gives it: `id` is the thread, `membershipId` the period
const thread = (overrides: Record<string, unknown> = {}) => ({
	id: 'thread-1',
	membershipId: 'period-1',
	createdAt: '1790947707140',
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
	lastMsg: {
		body: 'Hello',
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

const getList = (params: Record<string, unknown> = {}) =>
	closedChatsApiModule.getList({
		taskThreadIds: [],
		...params,
	});

const requestParams = () => mockSearchLeft.mock.calls[0][0];

describe('closedChatsApiModule.getList', () => {
	beforeEach(() => {
		mockSearchLeft.mockReset();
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
			sort: undefined,
		});
	});

	it.each([
		'+queue_name',
		'-queue_name',
		'+channel_name',
		'-channel_name',
	])('passes the %s sort', async (sort) => {
		await getList({
			sort,
		});

		expect(requestParams().sort).toBe(sort);
	});

	it('drops a sort the endpoint does not take', async () => {
		await getList({
			sort: '-created_at',
		});

		expect(requestParams().sort).toBeUndefined();
	});

	it('shows the channel as the source and the queue by name', async () => {
		respond({
			items: [
				thread({
					channel: {
						id: 'gate-1',
						name: 'Support Telegram',
						type: 'THREAD_CHANNEL_TYPE_TELEGRAM_BOT',
					},
					queue: {
						id: '12',
						name: 'Sales',
					},
				}),
			],
		});

		const { items } = await getList();

		expect(items[0].source).toEqual({
			name: 'Support Telegram',
			type: ChatChannelType.ThreadChannelTypeTelegramBot,
		});
		expect(items[0].queue).toBe('Sales');
	});

	it('maps the client to name and username', async () => {
		respond({
			items: [
				thread(),
			],
		});

		const { items } = await getList();

		expect(items[0]).toMatchObject({
			name: 'John Doe',
			username: 'john',
		});
	});

	it('falls back to the username when the client has no name', async () => {
		respond({
			items: [
				thread({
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

	it('leaves the fields the backend does not return empty', async () => {
		respond({
			items: [
				thread(),
			],
		});

		const { items } = await getList();

		expect(items[0].source).toBeUndefined();
		expect(items[0].queue).toBeUndefined();
		expect(items[0].startedAt).toBeUndefined();
		expect(items[0].endedAt).toBeUndefined();
		expect(items[0].duration).toBeUndefined();
		expect(items[0].message).toBeUndefined();
	});

	it('keys the row by the membership period and keeps the thread to open', async () => {
		const leftThread = thread();
		respond({
			items: [
				leftThread,
			],
		});

		const [row] = (await getList()).items;

		expect(row?.id).toBe('period-1');
		expect(row?.thread).toBe(leftThread);
	});

	it('keys the row by the thread when the backend sends no period', async () => {
		respond({
			items: [
				thread({
					membershipId: undefined,
				}),
			],
		});

		expect((await getList()).items[0]?.id).toBe('thread-1');
	});

	it('drops a thread any task backs, an offered one included', async () => {
		respond({
			items: [
				thread(),
				thread({
					id: 'thread-2',
					membershipId: 'period-2',
				}),
			],
		});

		const { items } = await getList({
			taskThreadIds: [
				'thread-1',
			],
		});

		expect(items.map(({ id }) => id)).toEqual([
			'period-2',
		]);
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
