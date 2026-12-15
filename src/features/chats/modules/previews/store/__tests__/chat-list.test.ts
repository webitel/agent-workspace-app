import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';

import type { ChatList, ChatListCursor } from '../../types/ChatList.types';

type FakeTask = {
	id: number;
	displayName?: string;
	displayNumber?: string;
	thread?: {
		id: string;
	};
};

const listedThreadIds = ref<string[]>([]);
const isTaskFeedReady = ref(true);
vi.mock('../../../../store/chats', () => ({
	useChatsStore: () => ({
		get listedThreadIds() {
			return listedThreadIds.value;
		},
		get isTaskFeedReady() {
			return isTaskFeedReady.value;
		},
	}),
}));

const syncMock = vi.fn();
const setUnreadCountMock = vi.fn();
vi.mock('../chat-previews', () => ({
	useChatPreviewsStore: () => ({
		sync: syncMock,
		setUnreadCount: setUnreadCountMock,
	}),
}));

const activeTasks = ref<FakeTask[]>([]);
const activeUnreadCount = ref(0);
const isFilteringUnread = ref(false);
const unreadThreadIds = ref(new Set<string>());
vi.mock('../chat-active', () => ({
	useChatActiveStore: () => ({
		get count() {
			return activeTasks.value.length;
		},
		get unreadCount() {
			return activeUnreadCount.value;
		},
		get isFilteringUnread() {
			return isFilteringUnread.value;
		},
		findActiveTask: (threadId: string) =>
			activeTasks.value.find((task) => task.thread?.id === threadId),
		matchesUnreadFilter: (task: FakeTask) =>
			!isFilteringUnread.value ||
			unreadThreadIds.value.has(task.thread?.id ?? ''),
	}),
}));

const snoozedTasks = ref<FakeTask[]>([]);
const snoozedThreadIds = ref(new Set<string>());
vi.mock('../chat-snoozed', () => ({
	useChatSnoozedStore: () => ({
		get tasks() {
			return snoozedTasks.value;
		},
		get count() {
			return snoozedTasks.value.length;
		},
		get threadIds() {
			return snoozedThreadIds.value;
		},
	}),
}));

const fetchChatListMock = vi.fn();
vi.mock('../../api/fetchChatList', () => ({
	fetchChatList: (...args: unknown[]) => fetchChatListMock(...args),
}));

let receiveThreadMessage: (message: { threadId?: string }) => void = () => {};
let receiveReconnected: () => void = () => {};
vi.mock('../../../../composables/useChatsSocket', () => ({
	useChatsSocket: () => ({
		onThreadMessage: (callback: typeof receiveThreadMessage) => {
			receiveThreadMessage = callback;
		},
		onReconnected: (callback: () => void) => {
			receiveReconnected = callback;
		},
	}),
}));

import { ChatListTab } from '../../enums/ChatListTab.enum';
import { useChatListStore } from '../chat-list';

// `null`, not `undefined`: passing undefined would re-apply the default
const buildChats = (count: number, firstId = 1): FakeTask[] =>
	Array.from(
		{
			length: count,
		},
		(_, index) => ({
			id: firstId + index,
			displayName: `Client ${firstId + index}`,
			thread: {
				id: `t${firstId + index}`,
			},
		}),
	);

const idsOf = (tasks: FakeTask[]) => tasks.map((task) => task.id);

const cursor = (id: string): ChatListCursor => ({
	id,
	value: id,
});

const page = (threadIds: string[], nextCursor?: ChatListCursor): ChatList => ({
	threads: threadIds.map((id) => ({
		id,
		unreadCount: 0,
	})),
	nextCursor,
});

// a page the test answers when it chooses, to let a newer read overtake it
const pendingPage = () => {
	let answer: (value: ChatList) => void = () => {};
	const promise = new Promise<ChatList>((resolve) => {
		answer = resolve;
	});
	return {
		promise,
		answer,
	};
};

// the store reads its first page as it starts; the pages after it answer loadMore
const loadStore = async (...pages: ChatList[]) => {
	for (const value of pages) fetchChatListMock.mockResolvedValueOnce(value);
	const store = useChatListStore();
	await flushPromises();
	return store;
};

describe('chat-list store', () => {
	beforeEach(() => {
		syncMock.mockReset();
		setUnreadCountMock.mockReset();
		fetchChatListMock.mockReset();
		fetchChatListMock.mockResolvedValue(page([]));
		listedThreadIds.value = [];
		isTaskFeedReady.value = true;
		snoozedTasks.value = [];
		snoozedThreadIds.value = new Set();
		activeTasks.value = [];
		activeUnreadCount.value = 0;
		isFilteringUnread.value = false;
		unreadThreadIds.value = new Set();
		setActivePinia(createPinia());
	});

	// the store's watcher reads the shared task list, so a store left running
	// would keep calling the shared sync mock from every later test
	afterEach(() => {
		useChatListStore().$dispose();
	});

	describe('chat previews', () => {
		it('gives the previews the thread ids of the loaded and the snoozed chats', async () => {
			activeTasks.value = buildChats(3);
			snoozedTasks.value = buildChats(1, 9);

			await loadStore(
				page([
					't3',
					't1',
				]),
			);

			expect(syncMock).toHaveBeenLastCalledWith([
				't3',
				't1',
				't9',
			]);
		});

		// an internal chat has no task, so there is no row to keep a last message for
		it('leaves out a loaded thread without a chat', async () => {
			activeTasks.value = buildChats(1);

			await loadStore(
				page([
					't1',
					'internal',
				]),
			);

			expect(syncMock).toHaveBeenLastCalledWith([
				't1',
			]);
		});

		it('hands the previews the unread count of each loaded thread', async () => {
			await loadStore({
				threads: [
					{
						id: 't1',
						unreadCount: 2,
					},
					{
						id: 't2',
						unreadCount: 0,
					},
				],
			});

			expect(setUnreadCountMock).toHaveBeenCalledWith('t1', 2);
			expect(setUnreadCountMock).toHaveBeenCalledWith('t2', 0);
		});
	});

	describe('tabs', () => {
		it('opens on the Active tab', () => {
			expect(useChatListStore().currentTab).toBe(ChatListTab.Active);
		});

		it('shows the loaded chats on the Active tab, in the order the server sent', async () => {
			activeTasks.value = buildChats(3);
			snoozedTasks.value = buildChats(1, 9);
			const store = await loadStore(
				page([
					't3',
					't1',
				]),
			);

			expect(idsOf(store.currentTasks)).toEqual([
				3,
				1,
			]);
		});

		it('shows the snoozed chats on the Snoozed tab', () => {
			activeTasks.value = buildChats(1);
			snoozedTasks.value = buildChats(1, 9);
			const store = useChatListStore();

			store.setTab(ChatListTab.Snoozed);

			expect(idsOf(store.currentTasks)).toEqual([
				9,
			]);
		});
	});

	describe('unread filter', () => {
		// the server read the unread threads; a chat read since stays out of sight
		it('hides a loaded chat read since its page came', async () => {
			activeTasks.value = buildChats(2);
			isFilteringUnread.value = true;
			unreadThreadIds.value = new Set([
				't2',
			]);

			const store = await loadStore(
				page([
					't1',
					't2',
				]),
			);

			expect(idsOf(store.currentTasks)).toEqual([
				2,
			]);
		});

		it('reads the first page again, unread only, once switched on', async () => {
			await loadStore(
				page(
					[
						't1',
					],
					cursor('t1'),
				),
			);

			isFilteringUnread.value = true;
			await flushPromises();

			expect(fetchChatListMock).toHaveBeenLastCalledWith({
				query: '',
				onlyUnread: true,
				cursor: undefined,
			});
		});
	});

	describe('search', () => {
		beforeEach(() => {
			activeTasks.value = buildChats(2);
			snoozedTasks.value = [
				{
					id: 9,
					displayName: 'Janet Smith',
				},
				{
					id: 10,
					displayName: 'John Doe',
				},
			];
		});

		it('reads the first page again for what was typed, trimmed', async () => {
			const store = await loadStore();

			store.setQuery('  john ');
			await flushPromises();

			expect(store.query).toBe('john');
			expect(fetchChatListMock).toHaveBeenLastCalledWith({
				query: 'john',
				onlyUnread: false,
				cursor: undefined,
			});
		});

		it('lists the chats the server found', async () => {
			const store = await loadStore(
				page([
					't1',
					't2',
				]),
			);
			fetchChatListMock.mockResolvedValueOnce(
				page([
					't2',
				]),
			);

			store.setQuery('john');
			await flushPromises();

			expect(idsOf(store.currentTasks)).toEqual([
				2,
			]);
		});

		// the Snoozed tab holds every snoozed chat, so it is searched on the client
		it('searches the Snoozed tab among its chats', () => {
			const store = useChatListStore();
			store.setTab(ChatListTab.Snoozed);

			store.setQuery('janet');

			expect(idsOf(store.currentTasks)).toEqual([
				9,
			]);
		});

		// the indicator is the tab's chat count, not what the search leaves of it
		it('does not change the tab indicators', () => {
			const store = useChatListStore();

			store.setQuery('jane');

			expect(store.activeCount).toBe(2);
			expect(store.snoozedCount).toBe(2);
		});
	});

	describe('paging', () => {
		it('reads the first page as it starts', async () => {
			await loadStore();

			expect(fetchChatListMock).toHaveBeenCalledOnce();
			expect(fetchChatListMock).toHaveBeenCalledWith({
				query: '',
				onlyUnread: false,
				cursor: undefined,
			});
		});

		it('shows that the first page is loading', async () => {
			const first = pendingPage();
			fetchChatListMock.mockReturnValueOnce(first.promise);
			const store = useChatListStore();

			expect(store.isLoading).toBe(true);

			first.answer(page([]));
			await flushPromises();

			expect(store.isLoading).toBe(false);
		});

		it('has more while the server gives a next cursor', async () => {
			const store = await loadStore(
				page(
					[
						't1',
					],
					cursor('t1'),
				),
			);

			expect(store.hasMore).toBe(true);
		});

		it('has no more after the last page', async () => {
			const store = await loadStore(
				page([
					't1',
				]),
			);

			expect(store.hasMore).toBe(false);
		});

		it('adds the next page after the loaded ones, read from the cursor', async () => {
			const store = await loadStore(
				page(
					[
						't1',
					],
					cursor('t1'),
				),
				page([
					't2',
				]),
			);

			await store.loadMore();

			expect(fetchChatListMock).toHaveBeenLastCalledWith({
				query: '',
				onlyUnread: false,
				cursor: cursor('t1'),
			});
			expect(store.threadIds).toEqual([
				't1',
				't2',
			]);
			expect(store.hasMore).toBe(false);
		});

		it('reads nothing more after the last page', async () => {
			const store = await loadStore(
				page([
					't1',
				]),
			);

			await store.loadMore();

			expect(fetchChatListMock).toHaveBeenCalledOnce();
		});

		it('reads one next page at a time', async () => {
			const store = await loadStore(
				page(
					[
						't1',
					],
					cursor('t1'),
				),
			);
			const next = pendingPage();
			fetchChatListMock.mockReturnValueOnce(next.promise);

			const loading = store.loadMore();
			expect(store.isLoadingMore).toBe(true);
			await store.loadMore();
			next.answer(
				page([
					't2',
				]),
			);
			await loading;

			expect(fetchChatListMock).toHaveBeenCalledTimes(2);
			expect(store.isLoadingMore).toBe(false);
		});

		// the end of the list stays in view and would ask again at once
		it('stops reading on a failed page, keeping the rows', async () => {
			const store = await loadStore(
				page(
					[
						't1',
					],
					cursor('t1'),
				),
			);
			fetchChatListMock.mockRejectedValueOnce(new Error('offline'));

			await store.loadMore();

			expect(store.threadIds).toEqual([
				't1',
			]);
			expect(store.hasMore).toBe(false);
			expect(store.isLoadingMore).toBe(false);
		});
	});

	describe('reload', () => {
		it('lists the first page again in place of the loaded ones', async () => {
			const store = await loadStore(
				page(
					[
						't1',
					],
					cursor('t1'),
				),
				page([
					't2',
				]),
			);
			await store.loadMore();
			fetchChatListMock.mockResolvedValueOnce(
				page([
					't5',
				]),
			);

			await store.reload();

			expect(store.threadIds).toEqual([
				't5',
			]);
		});

		it('keeps the rows when the reload fails', async () => {
			const store = await loadStore(
				page(
					[
						't1',
					],
					cursor('t1'),
				),
			);
			fetchChatListMock.mockRejectedValueOnce(new Error('offline'));

			await store.reload();

			expect(store.threadIds).toEqual([
				't1',
			]);
			expect(store.hasMore).toBe(false);
			expect(store.isLoading).toBe(false);
		});

		// a page read for an older search would mix in rows it no longer matches
		it('drops a first page read for an older search', async () => {
			const store = await loadStore();
			const older = pendingPage();
			fetchChatListMock
				.mockReturnValueOnce(older.promise)
				.mockResolvedValueOnce(
					page([
						't2',
					]),
				);

			store.setQuery('jane');
			await nextTick();
			store.setQuery('john');
			await flushPromises();
			older.answer(
				page([
					't1',
				]),
			);
			await flushPromises();

			expect(store.threadIds).toEqual([
				't2',
			]);
			expect(store.isLoading).toBe(false);
		});

		it('drops a next page read before a reload', async () => {
			const store = await loadStore(
				page(
					[
						't1',
					],
					cursor('t1'),
				),
			);
			const older = pendingPage();
			fetchChatListMock
				.mockReturnValueOnce(older.promise)
				.mockResolvedValueOnce(
					page([
						't5',
					]),
				);

			const loading = store.loadMore();
			await store.reload();
			older.answer(
				page([
					't2',
				]),
			);
			await loading;

			expect(store.threadIds).toEqual([
				't5',
			]);
			expect(store.isLoadingMore).toBe(false);
		});

		// the order may have changed unheard while the socket was down
		it('reads the first page again after the socket reconnects', async () => {
			const store = await loadStore(
				page([
					't1',
				]),
			);
			fetchChatListMock.mockResolvedValueOnce(
				page([
					't2',
					't1',
				]),
			);

			receiveReconnected();
			await flushPromises();

			expect(store.threadIds).toEqual([
				't2',
				't1',
			]);
		});
	});

	describe('new activity', () => {
		it('moves the thread of a new message to the top', async () => {
			const store = await loadStore(
				page([
					't1',
					't2',
					't3',
				]),
			);

			receiveThreadMessage({
				threadId: 't3',
			});

			expect(store.threadIds).toEqual([
				't3',
				't1',
				't2',
			]);
		});

		// the server sorts it there too, so its own page does not bring it again
		it('puts a thread not loaded yet on top, once', async () => {
			const store = await loadStore(
				page(
					[
						't1',
					],
					cursor('t1'),
				),
				page([
					't9',
					't2',
				]),
			);

			receiveThreadMessage({
				threadId: 't9',
			});
			await store.loadMore();

			expect(store.threadIds).toEqual([
				't9',
				't1',
				't2',
			]);
		});

		it('ignores a message with no thread', async () => {
			const store = await loadStore(
				page([
					't1',
					't2',
				]),
			);

			receiveThreadMessage({});

			expect(store.threadIds).toEqual([
				't1',
				't2',
			]);
		});

		// a thread outside the search must not join the list
		it('moves only the found threads under a search', async () => {
			const store = await loadStore();
			fetchChatListMock.mockResolvedValueOnce(
				page([
					't1',
					't2',
				]),
			);
			store.setQuery('jane');
			await flushPromises();

			receiveThreadMessage({
				threadId: 't9',
			});
			receiveThreadMessage({
				threadId: 't2',
			});

			expect(store.threadIds).toEqual([
				't2',
				't1',
			]);
		});

		it('puts a chat accepted after the task feed arrived on top', async () => {
			listedThreadIds.value = [
				't1',
			];
			const store = await loadStore(
				page([
					't1',
				]),
			);

			listedThreadIds.value = [
				't1',
				't7',
			];
			await nextTick();

			expect(store.threadIds).toEqual([
				't7',
				't1',
			]);
		});

		// otherwise every chat would count as new and the paging would be gone
		it("does not move chats on the task feed's first fill", async () => {
			isTaskFeedReady.value = false;
			const store = await loadStore(
				page([
					't1',
				]),
			);

			listedThreadIds.value = [
				't1',
				't2',
				't3',
			];
			isTaskFeedReady.value = true;
			await nextTick();

			expect(store.threadIds).toEqual([
				't1',
			]);
		});

		it('puts a chat back from Snoozed on top', async () => {
			snoozedThreadIds.value = new Set([
				't2',
			]);
			const store = await loadStore(
				page([
					't1',
				]),
			);

			snoozedThreadIds.value = new Set();
			await nextTick();

			expect(store.threadIds).toEqual([
				't2',
				't1',
			]);
		});
	});

	describe('tab indicators', () => {
		it('counts the chats of each tab', () => {
			activeTasks.value = buildChats(3);
			snoozedTasks.value = buildChats(2, 9);
			const store = useChatListStore();

			expect(store.activeCount).toBe(3);
			expect(store.snoozedCount).toBe(2);
		});

		it('carries the unread count of the Active tab', () => {
			activeUnreadCount.value = 4;
			const store = useChatListStore();

			expect(store.unreadCount).toBe(4);
		});
	});
});
