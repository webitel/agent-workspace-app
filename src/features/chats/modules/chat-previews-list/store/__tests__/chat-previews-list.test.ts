import { flushPromises } from '@vue/test-utils';
import type { ISocketMessage, IThread } from '@webitel/chat-web-sdk';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';

import type {
	ChatPreviewsListCursor,
	ChatPreviewsListPage,
} from '../../types/ChatPreviewsList.types';

type FakeTask = {
	id: number;
	displayName?: string;
	displayNumber?: string;
	thread?: {
		id: string;
	};
};

// the previews' order: chat-web-sdk keeps it from the socket, newest last
// message first
const order = ref<string[]>([]);
const seedThreadsMock = vi.fn();
// each chat's client as the read of the listed chats gave it, by thread id
const clients = ref<Record<string, unknown>>({});
vi.mock('../../modules/previews/store/chat-previews', () => ({
	useChatPreviewsStore: () => ({
		get orderedThreadIds() {
			return order.value;
		},
		seedThreads: seedThreadsMock,
		client: (threadId: string) => clients.value[threadId],
	}),
}));

const activeThreadIds = ref<string[]>([]);
const activeUnreadCount = ref(0);
const isFilteringUnread = ref(false);
const unreadThreadIds = ref(new Set<string>());
const setOnlyUnreadMock = vi.fn();
const toggleOnlyUnreadMock = vi.fn();
vi.mock('../../modules/tabs/store/chat-active', () => ({
	useChatActiveStore: () => ({
		get count() {
			return activeThreadIds.value.length;
		},
		get unreadCount() {
			return activeUnreadCount.value;
		},
		get isFilteringUnread() {
			return isFilteringUnread.value;
		},
		get activeThreadIds() {
			return activeThreadIds.value;
		},
		matchesUnreadFilter: (threadId: string) =>
			!isFilteringUnread.value || unreadThreadIds.value.has(threadId),
		setOnlyUnread: setOnlyUnreadMock,
		toggleOnlyUnread: toggleOnlyUnreadMock,
	}),
}));

const snoozedTasks = ref<FakeTask[]>([]);
vi.mock('../../modules/tabs/store/chat-snoozed', () => ({
	useChatSnoozedStore: () => ({
		get tasks() {
			return snoozedTasks.value;
		},
		get count() {
			return snoozedTasks.value.length;
		},
	}),
}));

const fetchChatPreviewsListMock = vi.fn();
vi.mock('../../api/fetchChatPreviewsList', () => ({
	fetchChatPreviewsList: (...args: unknown[]) =>
		fetchChatPreviewsListMock(...args),
}));

let receiveReconnected: () => void = () => {};
let receiveThreadMessage: (message: ISocketMessage) => void = () => {};
vi.mock('../../../../composables/useChatsSocket', () => ({
	useChatsSocket: () => ({
		onReconnected: (callback: () => void) => {
			receiveReconnected = callback;
		},
		onThreadMessage: (callback: (message: ISocketMessage) => void) => {
			receiveThreadMessage = callback;
		},
	}),
}));

import { ChatPreviewsListTab } from '../../enums/ChatPreviewsListTab.enum';
import { useChatPreviewsListStore } from '../chat-previews-list';

const buildTask = (id: number, displayName = `Client ${id}`): FakeTask => ({
	id,
	displayName,
	thread: {
		id: `t${id}`,
	},
});

/** The chats socket pushes a new message in this thread. */
const pushMessage = (threadId: string, type = 'text') =>
	receiveThreadMessage({
		threadId,
		type,
	} as ISocketMessage);

const cursor = (id: string): ChatPreviewsListCursor => ({
	id,
	value: id,
});

const page = (
	threadIds: string[],
	nextCursor?: ChatPreviewsListCursor,
): ChatPreviewsListPage => ({
	threads: threadIds.map(
		(id) =>
			({
				id,
			}) as IThread,
	),
	nextCursor,
});

// a page the test answers when it chooses, to let a newer read overtake it
const pendingPage = () => {
	let answer: (value: ChatPreviewsListPage) => void = () => {};
	const promise = new Promise<ChatPreviewsListPage>((resolve) => {
		answer = resolve;
	});
	return {
		promise,
		answer,
	};
};

// the store reads its first page as it starts; the pages after it answer loadMore
const loadStore = async (...pages: ChatPreviewsListPage[]) => {
	for (const value of pages)
		fetchChatPreviewsListMock.mockResolvedValueOnce(value);
	const store = useChatPreviewsListStore();
	await flushPromises();
	return store;
};

describe('chat-previews-list store', () => {
	beforeEach(() => {
		fetchChatPreviewsListMock.mockReset();
		fetchChatPreviewsListMock.mockResolvedValue(page([]));
		setOnlyUnreadMock.mockClear();
		toggleOnlyUnreadMock.mockClear();
		seedThreadsMock.mockClear();
		order.value = [];
		clients.value = {};
		snoozedTasks.value = [];
		activeThreadIds.value = [];
		activeUnreadCount.value = 0;
		isFilteringUnread.value = false;
		unreadThreadIds.value = new Set();
		setActivePinia(createPinia());
	});

	// the store's watchers read the shared refs, so a store left running would
	// read the next test's pages
	afterEach(() => {
		useChatPreviewsListStore().$dispose();
	});

	describe('tabs', () => {
		it('opens on the Active tab', () => {
			expect(useChatPreviewsListStore().currentTab).toBe(
				ChatPreviewsListTab.Active,
			);
		});

		it('shows the loaded chats on the Active tab', async () => {
			snoozedTasks.value = [
				buildTask(9),
			];
			order.value = [
				't1',
				't2',
			];

			const store = await loadStore(
				page([
					't1',
					't2',
				]),
			);

			expect(store.currentThreadIds).toEqual([
				't1',
				't2',
			]);
		});

		it('shows the snoozed chats on the Snoozed tab', () => {
			snoozedTasks.value = [
				buildTask(9),
			];
			const store = useChatPreviewsListStore();

			store.setTab(ChatPreviewsListTab.Snoozed);

			expect(store.currentThreadIds).toEqual([
				't9',
			]);
		});
	});

	describe('order', () => {
		it("shows the loaded chats in the previews' order, not the page's", async () => {
			order.value = [
				't3',
				't1',
				't2',
			];

			const store = await loadStore(
				page([
					't1',
					't2',
					't3',
				]),
			);

			expect(store.currentThreadIds).toEqual([
				't3',
				't1',
				't2',
			]);
		});

		it('follows the previews as a thread moves up', async () => {
			order.value = [
				't1',
				't2',
			];
			const store = await loadStore(
				page([
					't1',
					't2',
				]),
			);

			order.value = [
				't2',
				't1',
			];

			expect(store.currentThreadIds).toEqual([
				't2',
				't1',
			]);
		});

		// the previews hold internal chats and pages not loaded yet too, and a gap
		// filled from them or from the tasks would hide a wrong answer
		it('shows only what the server returned, after the last page too', async () => {
			activeThreadIds.value = [
				't1',
				't2',
				't3',
			];
			order.value = [
				't3',
				't1',
				't2',
			];

			const store = await loadStore(
				page([
					't1',
				]),
			);

			expect(store.currentThreadIds).toEqual([
				't1',
			]);
		});

		it('shows nothing when the server returned nothing', async () => {
			activeThreadIds.value = [
				't1',
			];
			order.value = [
				't1',
			];

			const store = await loadStore(page([]));

			expect(store.currentThreadIds).toEqual([]);
			expect(store.activeCount).toBe(1);
		});

		// its item would have no name
		it('shows no item for a loaded thread the previews have not read yet', async () => {
			order.value = [
				't1',
			];

			const store = await loadStore(
				page([
					't1',
					't2',
				]),
			);

			expect(store.currentThreadIds).toEqual([
				't1',
			]);
		});

		// a thread outside the search must not join the list
		it('shows only the found threads under a search', async () => {
			const store = await loadStore();
			fetchChatPreviewsListMock.mockResolvedValueOnce(
				page([
					't1',
					't2',
				]),
			);
			store.setQuery('jane');
			await flushPromises();

			order.value = [
				't3',
				't2',
				't1',
			];

			expect(store.currentThreadIds).toEqual([
				't2',
				't1',
			]);
		});
	});

	describe('socket events', () => {
		beforeEach(() => {
			activeThreadIds.value = [
				't1',
				't2',
			];
			order.value = [
				't3',
				't2',
				't1',
				'internal',
			];
		});

		it('lists a chat with a new message before its page is loaded', async () => {
			const store = await loadStore(
				page(
					[
						't1',
					],
					cursor('t1'),
				),
			);

			pushMessage('t2');

			expect(store.currentThreadIds).toEqual([
				't2',
				't1',
			]);
		});

		it('lists no chat for a system notice', async () => {
			const store = await loadStore();

			pushMessage('t2', 'system');

			expect(store.currentThreadIds).toEqual([]);
		});

		// the socket brings internal and snoozed chats' messages too
		it('lists no thread that is not an active chat', async () => {
			const store = await loadStore();

			pushMessage('internal');

			expect(store.currentThreadIds).toEqual([]);
		});

		it('lists a chat that joins the tab', async () => {
			const store = await loadStore();

			activeThreadIds.value = [
				't1',
				't2',
				't3',
			];
			await nextTick();

			expect(store.currentThreadIds).toEqual([
				't3',
			]);
		});

		it('drops a chat that leaves the tab, from a page or added', async () => {
			const store = await loadStore(
				page([
					't1',
				]),
			);
			pushMessage('t2');
			expect(store.currentThreadIds).toEqual([
				't2',
				't1',
			]);

			activeThreadIds.value = [];
			await nextTick();

			expect(store.currentThreadIds).toEqual([]);
		});

		// the page may have been read before the event
		it('keeps a chat added while the list is reloading', async () => {
			const store = await loadStore();
			const first = pendingPage();
			fetchChatPreviewsListMock.mockReturnValueOnce(first.promise);

			const reloading = store.reload();
			pushMessage('t2');
			first.answer(
				page([
					't1',
				]),
			);
			await reloading;

			expect(store.currentThreadIds).toEqual([
				't2',
				't1',
			]);
		});

		it('shows an added chat only once the search is cleared', async () => {
			const store = await loadStore();
			store.setQuery('jane');
			await flushPromises();

			pushMessage('t2');
			expect(store.currentThreadIds).toEqual([]);

			store.setQuery('');
			await flushPromises();
			expect(store.currentThreadIds).toEqual([
				't2',
			]);
		});
	});

	describe('unread filter', () => {
		// the server read the unread threads; a chat read since stays out of sight
		it('hides a loaded chat read since its page came', async () => {
			isFilteringUnread.value = true;
			unreadThreadIds.value = new Set([
				't2',
			]);
			order.value = [
				't1',
				't2',
			];

			const store = await loadStore(
				page([
					't1',
					't2',
				]),
			);

			expect(store.currentThreadIds).toEqual([
				't2',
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

			expect(fetchChatPreviewsListMock).toHaveBeenLastCalledWith({
				query: '',
				onlyUnread: true,
				cursor: undefined,
			});
		});

		it('switches the filter on the Active tab', () => {
			const store = useChatPreviewsListStore();

			store.toggleOnlyUnread();

			expect(toggleOnlyUnreadMock).toHaveBeenCalledOnce();
			expect(store.currentTab).toBe(ChatPreviewsListTab.Active);
		});

		// AC_02.02.04
		it('hands the agent over to the Active tab with the filter on, from Snoozed', () => {
			const store = useChatPreviewsListStore();
			store.setTab(ChatPreviewsListTab.Snoozed);

			store.toggleOnlyUnread();

			expect(store.currentTab).toBe(ChatPreviewsListTab.Active);
			expect(setOnlyUnreadMock).toHaveBeenCalledWith(true);
			expect(toggleOnlyUnreadMock).not.toHaveBeenCalled();
		});
	});

	describe('search', () => {
		beforeEach(() => {
			activeThreadIds.value = [
				't1',
				't2',
			];
			snoozedTasks.value = [
				buildTask(9, 'Janet Smith'),
				buildTask(10, 'John Doe'),
			];
		});

		it('reads the first page again for what was typed, trimmed', async () => {
			const store = await loadStore();

			store.setQuery('  john ');
			await flushPromises();

			expect(store.query).toBe('john');
			expect(fetchChatPreviewsListMock).toHaveBeenLastCalledWith({
				query: 'john',
				onlyUnread: false,
				cursor: undefined,
			});
		});

		it('lists the chats the server found', async () => {
			order.value = [
				't1',
				't2',
			];
			const store = await loadStore(
				page([
					't1',
					't2',
				]),
			);
			fetchChatPreviewsListMock.mockResolvedValueOnce(
				page([
					't2',
				]),
			);

			store.setQuery('john');
			await flushPromises();

			expect(store.currentThreadIds).toEqual([
				't2',
			]);
		});

		// the Snoozed tab holds every snoozed chat, so it is searched on the client
		it('searches the Snoozed tab among its chats', () => {
			const store = useChatPreviewsListStore();
			store.setTab(ChatPreviewsListTab.Snoozed);

			store.setQuery('janet');

			expect(store.currentThreadIds).toEqual([
				't9',
			]);
		});

		// WS-239: the item shows the client's username, so it can be searched
		it('finds a snoozed chat by its client’s username once the chat is read', () => {
			clients.value = {
				t10: {
					sub: '592951161',
					type: 'telegram',
					username: 'irakuhar',
					name: 'Ira Kuhar',
				},
			};
			const store = useChatPreviewsListStore();
			store.setTab(ChatPreviewsListTab.Snoozed);

			store.setQuery('irakuh');

			expect(store.currentThreadIds).toEqual([
				't10',
			]);
		});

		// the indicator is the tab's chat count, not what the search leaves of it
		it('does not change the tab indicators', () => {
			const store = useChatPreviewsListStore();

			store.setQuery('jane');

			expect(store.activeCount).toBe(2);
			expect(store.snoozedCount).toBe(2);
		});
	});

	describe('paging', () => {
		it('reads the first page as it starts', async () => {
			await loadStore();

			expect(fetchChatPreviewsListMock).toHaveBeenCalledOnce();
			expect(fetchChatPreviewsListMock).toHaveBeenCalledWith({
				query: '',
				onlyUnread: false,
				cursor: undefined,
			});
		});

		// the items show with their page, not after a read of their own
		it('hands the page to the previews', async () => {
			await loadStore(
				page([
					't1',
				]),
			);

			expect(seedThreadsMock).toHaveBeenCalledWith([
				{
					id: 't1',
				},
			]);
		});

		it('shows that the first page is loading', async () => {
			const first = pendingPage();
			fetchChatPreviewsListMock.mockReturnValueOnce(first.promise);
			const store = useChatPreviewsListStore();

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

			expect(fetchChatPreviewsListMock).toHaveBeenLastCalledWith({
				query: '',
				onlyUnread: false,
				cursor: cursor('t1'),
			});
			expect(store.pageThreadIds).toEqual([
				't1',
				't2',
			]);
			expect(store.hasMore).toBe(false);
		});

		// a thread that moved up comes again on a later page
		it('keeps a thread once when a later page brings it again', async () => {
			const store = await loadStore(
				page(
					[
						't1',
						't2',
					],
					cursor('t2'),
				),
				page([
					't2',
					't3',
				]),
			);

			await store.loadMore();

			expect(store.pageThreadIds).toEqual([
				't1',
				't2',
				't3',
			]);
		});

		it('reads nothing more after the last page', async () => {
			const store = await loadStore(
				page([
					't1',
				]),
			);

			await store.loadMore();

			expect(fetchChatPreviewsListMock).toHaveBeenCalledOnce();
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
			fetchChatPreviewsListMock.mockReturnValueOnce(next.promise);

			const loading = store.loadMore();
			expect(store.isLoadingMore).toBe(true);
			await store.loadMore();
			next.answer(
				page([
					't2',
				]),
			);
			await loading;

			expect(fetchChatPreviewsListMock).toHaveBeenCalledTimes(2);
			expect(store.isLoadingMore).toBe(false);
		});

		// the end of the list stays in view and would ask again at once
		it('stops reading on a failed page, keeping the items', async () => {
			const store = await loadStore(
				page(
					[
						't1',
					],
					cursor('t1'),
				),
			);
			fetchChatPreviewsListMock.mockRejectedValueOnce(new Error('offline'));

			await store.loadMore();
			await store.loadMore();

			expect(store.pageThreadIds).toEqual([
				't1',
			]);
			expect(store.error).toBeInstanceOf(Error);
			expect(fetchChatPreviewsListMock).toHaveBeenCalledTimes(2);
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
			fetchChatPreviewsListMock.mockResolvedValueOnce(
				page([
					't5',
				]),
			);

			await store.reload();

			expect(store.pageThreadIds).toEqual([
				't5',
			]);
		});

		it('keeps the items when the reload fails', async () => {
			const store = await loadStore(
				page(
					[
						't1',
					],
					cursor('t1'),
				),
			);
			fetchChatPreviewsListMock.mockRejectedValueOnce(new Error('offline'));

			await store.reload();

			expect(store.pageThreadIds).toEqual([
				't1',
			]);
			expect(store.error).toBeInstanceOf(Error);
			expect(store.isLoading).toBe(false);
		});

		it('reads on again after a reload that follows a failed page', async () => {
			const store = await loadStore(
				page(
					[
						't1',
					],
					cursor('t1'),
				),
			);
			fetchChatPreviewsListMock
				.mockRejectedValueOnce(new Error('offline'))
				.mockResolvedValueOnce(
					page(
						[
							't1',
						],
						cursor('t1'),
					),
				)
				.mockResolvedValueOnce(
					page([
						't2',
					]),
				);
			await store.loadMore();

			await store.reload();
			await store.loadMore();

			expect(store.error).toBeNull();
			expect(store.pageThreadIds).toEqual([
				't1',
				't2',
			]);
		});

		// a page read for an older search would mix in items it no longer matches
		it('drops a first page read for an older search', async () => {
			const store = await loadStore();
			const older = pendingPage();
			fetchChatPreviewsListMock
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

			expect(store.pageThreadIds).toEqual([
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
			fetchChatPreviewsListMock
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

			expect(store.pageThreadIds).toEqual([
				't5',
			]);
			expect(store.isLoadingMore).toBe(false);
		});

		// what the server finds may have changed unheard while the socket was down
		it('reads the first page again after the socket reconnects', async () => {
			const store = await loadStore(
				page([
					't1',
				]),
			);
			fetchChatPreviewsListMock.mockResolvedValueOnce(
				page([
					't2',
					't1',
				]),
			);

			receiveReconnected();
			await flushPromises();

			expect(store.pageThreadIds).toEqual([
				't2',
				't1',
			]);
		});
	});

	describe('tab indicators', () => {
		it('counts the chats of each tab', () => {
			activeThreadIds.value = [
				't1',
				't2',
				't3',
			];
			snoozedTasks.value = [
				buildTask(9),
				buildTask(10),
			];
			const store = useChatPreviewsListStore();

			expect(store.activeCount).toBe(3);
			expect(store.snoozedCount).toBe(2);
		});

		it('carries the unread count of the Active tab', () => {
			activeUnreadCount.value = 4;
			const store = useChatPreviewsListStore();

			expect(store.unreadCount).toBe(4);
		});
	});
});
