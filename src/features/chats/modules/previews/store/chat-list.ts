import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref, shallowRef, watch } from 'vue';

import { useChatsSocket } from '../../../composables/useChatsSocket';
import { useChatsStore } from '../../../store/chats';
import type { ISocketMessage } from '../../../types/ChatSession.types';
import { fetchChatList } from '../api/fetchChatList';
import { ChatListTab } from '../enums/ChatListTab.enum';
import { matchesChatSearch } from '../scripts/matchesChatSearch';
import type { ChatListCursor, ChatListPage } from '../types/ChatList.types';
import { useChatActiveStore } from './chat-active';
import { useChatPreviewsStore } from './chat-previews';
import { useChatSnoozedStore } from './chat-snoozed';

/**
 * Which tab of the chat list is open and what it shows, with each tab's count
 * for its indicator (US_02.12). The Active tab is the agent's threads read a page
 * at a time by cursor, newest last message first, shown where the agent has a
 * task for them (ADR-0037). Also hands the shown chats to the previews, which
 * keep a last message for each.
 */
export const useChatListStore = defineStore('chat-list', () => {
	const chatsStore = useChatsStore();
	const previewsStore = useChatPreviewsStore();
	const activeStore = useChatActiveStore();
	const snoozedStore = useChatSnoozedStore();
	const { onThreadMessage, onReconnected } = useChatsSocket();

	const currentTab = ref<ChatListTab>(ChatListTab.Active);
	const query = ref('');

	// the loaded pages' threads in the server's order, with the ones that moved up
	// since put on top; reassigned, never mutated
	const threadIds = shallowRef<string[]>([]);
	const nextCursor = shallowRef<ChatListCursor>();
	const isLoading = ref(false);
	const isLoadingMore = ref(false);
	// bumped by every page that lands, even one that adds no row, so the end of
	// the list is watched afresh
	const loadedPageCount = ref(0);
	const hasMore = computed(() => Boolean(nextCursor.value));

	// only the newest reload's pages may land: a page read for an older search or
	// filter would mix in rows it no longer matches
	let latestReload = 0;

	const loadedTasks = computed(() =>
		threadIds.value.flatMap(
			(threadId) => activeStore.findActiveTask(threadId) ?? [],
		),
	);

	// the Snoozed tab is every snoozed chat, so it is still searched here
	const currentTasks = computed(() =>
		currentTab.value === ChatListTab.Snoozed
			? snoozedStore.tasks.filter((task) =>
					matchesChatSearch(task, query.value),
				)
			: loadedTasks.value.filter(activeStore.matchesUnreadFilter),
	);

	// the indicators count each tab's chats, not what the search or the unread
	// filter leaves of them
	const activeCount = computed(() => activeStore.count);
	const snoozedCount = computed(() => snoozedStore.count);
	const unreadCount = computed(() => activeStore.unreadCount);

	function setTab(tab: ChatListTab) {
		currentTab.value = tab;
	}

	function setQuery(value: string) {
		query.value = value.trim();
	}

	function fetchPage(cursor?: ChatListCursor) {
		return fetchChatList({
			query: query.value,
			onlyUnread: activeStore.isFilteringUnread,
			cursor,
		});
	}

	function appendPage({ threads, nextCursor: cursor }: ChatListPage) {
		for (const thread of threads) {
			previewsStore.setUnreadCount(thread.id, thread.unreadCount);
			previewsStore.setChannel(thread.id, thread.channel);
			previewsStore.setClientContact(thread.id, thread.clientContact);
			previewsStore.setLastMessage(thread.id, thread.lastMessage);
		}
		// a thread moved on top while the page was in flight is already listed
		const listed = new Set(threadIds.value);
		threadIds.value = [
			...threadIds.value,
			...threads.flatMap(({ id }) => (listed.has(id) ? [] : id)),
		];
		nextCursor.value = cursor;
		loadedPageCount.value += 1;
	}

	/** Reads the Active tab again from its first page. */
	async function reload() {
		const reloadId = ++latestReload;
		isLoading.value = true;
		isLoadingMore.value = false;
		try {
			const page = await fetchPage();
			if (reloadId !== latestReload) return;
			threadIds.value = [];
			appendPage(page);
		} catch {
			// the rows shown stay; nothing more is read until the next reload
			if (reloadId === latestReload) nextCursor.value = undefined;
		} finally {
			if (reloadId === latestReload) isLoading.value = false;
		}
	}

	/** Reads the page after the last one, from where the server said it stopped. */
	async function loadMore() {
		if (!nextCursor.value || isLoading.value || isLoadingMore.value) return;
		const reloadId = latestReload;
		isLoadingMore.value = true;
		try {
			const page = await fetchPage(nextCursor.value);
			if (reloadId === latestReload) appendPage(page);
		} catch {
			// stop here: the end of the list stays in view and would ask again at once
			if (reloadId === latestReload) nextCursor.value = undefined;
		} finally {
			if (reloadId === latestReload) isLoadingMore.value = false;
		}
	}

	function moveToTop(threadId: string) {
		threadIds.value = [
			threadId,
			...threadIds.value.filter((id) => id !== threadId),
		];
	}

	// a chat that joins the tab under a search shows only if the search finds it
	function moveMatchingToTop(threadId: string) {
		const task = activeStore.findActiveTask(threadId);
		if (task && !matchesChatSearch(task, query.value)) return;
		moveToTop(threadId);
	}

	/**
	 * A new message makes its thread the newest, which is where the server sorts
	 * it too, so the next page does not bring it again. Under a search only found
	 * rows move: a thread outside it must not join the list.
	 */
	function receiveMessage({ threadId }: ISocketMessage) {
		if (!threadId) return;
		if (query.value && !threadIds.value.includes(threadId)) return;
		moveToTop(threadId);
	}

	const addedIds = (ids: readonly string[], previous: readonly string[]) => {
		const known = new Set(previous);
		return ids.filter((id) => !known.has(id));
	};

	/**
	 * The previews follow the loaded chats, not what the unread filter leaves
	 * showing: a chat it hides still has a last message to keep current. `sync` is
	 * idempotent, so the SDK mutating tasks in place and re-running this costs
	 * nothing.
	 */
	watch(
		() =>
			[
				...loadedTasks.value,
				...snoozedStore.tasks,
			].flatMap((task) => task.thread?.id ?? []),
		(shownThreadIds) => previewsStore.sync(shownThreadIds),
		{
			immediate: true,
		},
	);

	// a chat accepted after the feed arrived is the newest activity: it goes on
	// top instead of waiting for its page. The feed's first fill is skipped, or
	// every chat would count as new and the paging would be gone
	watch(
		() =>
			[
				chatsStore.listedThreadIds,
				chatsStore.isTaskFeedReady,
			] as const,
		([ids, isReady], [previousIds, wasReady]) => {
			if (!isReady || !wasReady) return;
			addedIds(ids, previousIds).forEach(moveMatchingToTop);
		},
	);

	// a chat back from Snoozed returns to Active on top, as the agent expects
	watch(
		() => [
			...snoozedStore.threadIds,
		],
		(ids, previousIds) => addedIds(previousIds, ids).forEach(moveMatchingToTop),
	);

	watch(
		[
			query,
			() => activeStore.isFilteringUnread,
		],
		() => void reload(),
	);
	onThreadMessage(receiveMessage);
	// the socket was down: the order may have changed unheard
	onReconnected(() => void reload());
	void reload();

	return {
		// state
		currentTab,
		query,
		threadIds,
		isLoading,
		isLoadingMore,
		loadedPageCount,

		// getters
		currentTasks,
		hasMore,
		activeCount,
		snoozedCount,
		unreadCount,

		// actions
		setTab,
		setQuery,
		reload,
		loadMore,
	};
});

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(useChatListStore, import.meta.hot));
}
