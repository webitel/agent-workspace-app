import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchThreadsMock = vi.fn();
vi.mock('../../../../api/chatSdk', () => ({
	threadsService: {
		fetchThreads: (...args: unknown[]) => fetchThreadsMock(...args),
	},
}));

import { fetchChatList } from '../fetchChatList';

describe('fetchChatList', () => {
	beforeEach(() => {
		fetchThreadsMock.mockReset();
		fetchThreadsMock.mockResolvedValue({
			items: [],
			next: false,
		});
	});

	it('reads the newest threads first, leaving snoozed ones to their tab', async () => {
		await fetchChatList({
			query: '',
			onlyUnread: false,
		});

		expect(fetchThreadsMock).toHaveBeenCalledWith(
			expect.objectContaining({
				sort: '-last_msg_at',
				excludeTags: [
					'snoozed',
				],
				fields: [
					'id',
					'unreadCount',
				],
			}),
		);
	});

	it('sends no search, unread filter or cursor when there are none', async () => {
		await fetchChatList({
			query: '',
			onlyUnread: false,
		});

		expect(fetchThreadsMock.mock.calls[0][0]).toMatchObject({
			q: undefined,
			unread: undefined,
			cursorId: undefined,
			cursorValue: undefined,
		});
	});

	it('searches by the query and asks for unread threads only when filtered', async () => {
		await fetchChatList({
			query: 'jane',
			onlyUnread: true,
		});

		expect(fetchThreadsMock).toHaveBeenCalledWith(
			expect.objectContaining({
				q: 'jane',
				unread: true,
			}),
		);
	});

	it('starts from the cursor the server gave', async () => {
		await fetchChatList({
			query: '',
			onlyUnread: false,
			cursor: {
				id: 't5',
				value: '1700000000',
			},
		});

		expect(fetchThreadsMock).toHaveBeenCalledWith(
			expect.objectContaining({
				cursorId: 't5',
				cursorValue: '1700000000',
			}),
		);
	});

	it('returns the threads with their unread counts, zero when there is none', async () => {
		fetchThreadsMock.mockResolvedValue({
			items: [
				{
					id: 't1',
					unreadCount: 3,
				},
				{
					id: 't2',
				},
			],
			next: false,
		});

		await expect(
			fetchChatList({
				query: '',
				onlyUnread: false,
			}),
		).resolves.toEqual({
			threads: [
				{
					id: 't1',
					unreadCount: 3,
				},
				{
					id: 't2',
					unreadCount: 0,
				},
			],
			nextCursor: undefined,
		});
	});

	it('gives the next cursor while there is a next page', async () => {
		fetchThreadsMock.mockResolvedValue({
			items: [],
			next: true,
			nextCursor: {
				id: 't2',
				value: '1700000000',
			},
		});

		const { nextCursor } = await fetchChatList({
			query: '',
			onlyUnread: false,
		});

		expect(nextCursor).toEqual({
			id: 't2',
			value: '1700000000',
		});
	});

	// the cursor may still come with the last page; it must not read as "more"
	it('gives no cursor on the last page', async () => {
		fetchThreadsMock.mockResolvedValue({
			items: [],
			next: false,
			nextCursor: {
				id: 't2',
				value: '1700000000',
			},
		});

		const { nextCursor } = await fetchChatList({
			query: '',
			onlyUnread: false,
		});

		expect(nextCursor).toBeUndefined();
	});
});
