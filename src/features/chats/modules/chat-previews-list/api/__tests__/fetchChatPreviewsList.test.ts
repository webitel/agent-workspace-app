import { THREAD_PREVIEW_FIELDS } from '@webitel/chat-web-sdk';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchThreadsMock = vi.fn();
vi.mock('../../../../api/chatSdk', () => ({
	threadsService: {
		fetchThreads: (...args: unknown[]) => fetchThreadsMock(...args),
	},
}));

import { fetchChatPreviewsList } from '../fetchChatPreviewsList';

describe('fetchChatPreviewsList', () => {
	beforeEach(() => {
		fetchThreadsMock.mockReset();
		fetchThreadsMock.mockResolvedValue({
			items: [],
		});
	});

	it('reads the newest call-center threads first, leaving snoozed ones to their tab', async () => {
		await fetchChatPreviewsList({
			query: '',
			onlyUnread: false,
		});

		expect(fetchThreadsMock).toHaveBeenCalledWith(
			expect.objectContaining({
				sort: '-last_msg_at',
				queued: true,
				excludeTags: [
					'snoozed',
				],
				fields: [
					...THREAD_PREVIEW_FIELDS,
				],
			}),
		);
	});

	it('sends no search, unread filter or cursor when there are none', async () => {
		await fetchChatPreviewsList({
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
		await fetchChatPreviewsList({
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

	// AC_02.01.03: by default the server also matches the thread's subject, its
	// variables and the agent's own name
	it('searches only by who the agent talks to', async () => {
		await fetchChatPreviewsList({
			query: 'jane',
			onlyUnread: false,
		});

		expect(fetchThreadsMock).toHaveBeenCalledWith(
			expect.objectContaining({
				q: 'jane',
				qScope: 'THREAD_SEARCH_QUERY_SCOPE_COUNTERPARTS',
			}),
		);
	});

	it('starts from the cursor the server gave', async () => {
		await fetchChatPreviewsList({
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

	it('returns the threads as the server gave them, for the previews to hold', async () => {
		const threads = [
			{
				id: 't1',
				unreadCount: 3,
			},
			{
				id: 't2',
			},
		];
		fetchThreadsMock.mockResolvedValue({
			items: threads,
		});

		await expect(
			fetchChatPreviewsList({
				query: '',
				onlyUnread: false,
			}),
		).resolves.toEqual({
			threads,
			nextCursor: undefined,
		});
	});

	it('gives the next cursor while there is a next page', async () => {
		fetchThreadsMock.mockResolvedValue({
			items: [],
			nextCursor: {
				id: 't2',
				value: '1700000000',
			},
		});

		const { nextCursor } = await fetchChatPreviewsList({
			query: '',
			onlyUnread: false,
		});

		expect(nextCursor).toEqual({
			id: 't2',
			value: '1700000000',
		});
	});
});
