import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref, shallowRef, watch } from 'vue';

import { useChatsSocket } from '../../../composables/useChatsSocket';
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
 * at a time by cursor, shown where the agent has a task for them (ADR-0039), in
 * the order chat-web-sdk's thread previews keep (ADR-0038).
 */
export const useChatListStore = defineStore('chat-list', () => {
	const previewsStore = useChatPreviewsStore();
	const activeStore = useChatActiveStore();
	const snoozedStore = useChatSnoozedStore();
	const { onReconnected } = useChatsSocket();

	const currentTab = ref<ChatListTab>(ChatListTab.Active);
	const query = ref('');

	// the threads the loaded pages brought; reassigned, never mutated
	const threadIds = shallowRef<string[]>([]);
	const nextCursor = shallowRef<ChatListCursor>();
	const isLoading = ref(false);
	const isLoadingMore = ref(false);
	// the last read failed; reading stops here until the next reload, as the end
	// of the list stays in view and would ask again at once
	const error = ref<unknown>(null);
	// bumped by every page that lands, even one that adds no row, so the end of
	// the list is watched afresh
	const loadedPageCount = ref(0);
	const hasMore = computed(() => Boolean(nextCursor.value));

	// only the newest reload's pages may land: a page read for an older search or
	// filter would mix in rows it no longer matches
	let latestReload = 0;

	/**
	 * The Active tab's rows in the previews' order. Without a search that is
	 * every thread down to the last loaded one, so a thread that moved up from a
	 * page not loaded yet shows too, and every thread once the last page is in,
	 * so a chat that joined the tab since (back from Snoozed, transferred)
	 * shows wherever its last message puts it; under a search only the found
	 * threads show.
	 */
	const shownThreadIds = computed(() => {
		const loaded = new Set(threadIds.value);
		const { order } = previewsStore;
		if (query.value) return order.filter((threadId) => loaded.has(threadId));
		if (loadedPageCount.value > 0 && !hasMore.value) return order;
		const lastLoaded = order.findLastIndex((threadId) => loaded.has(threadId));
		return order.slice(0, lastLoaded + 1);
	});

	const shownTasks = computed(() =>
		shownThreadIds.value.flatMap(
			(threadId) => activeStore.findActiveTask(threadId) ?? [],
		),
	);

	// the Snoozed tab is every snoozed chat, so it is still searched here
	const currentTasks = computed(() =>
		currentTab.value === ChatListTab.Snoozed
			? snoozedStore.tasks.filter((task) =>
					matchesChatSearch(task, query.value),
				)
			: shownTasks.value.filter(activeStore.matchesUnreadFilter),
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

	function appendPage({
		threadIds: pageThreadIds,
		nextCursor: cursor,
	}: ChatListPage) {
		// a thread that moved up can come again on a later page
		const listed = new Set(threadIds.value);
		threadIds.value = [
			...threadIds.value,
			...pageThreadIds.filter((threadId) => !listed.has(threadId)),
		];
		nextCursor.value = cursor;
		loadedPageCount.value += 1;
	}

	/** Reads the Active tab again from its first page. */
	async function reload() {
		const reloadId = ++latestReload;
		isLoading.value = true;
		isLoadingMore.value = false;
		error.value = null;
		try {
			const page = await fetchPage();
			if (reloadId !== latestReload) return;
			threadIds.value = [];
			appendPage(page);
		} catch (err) {
			// the rows shown stay
			if (reloadId === latestReload) error.value = err;
		} finally {
			if (reloadId === latestReload) isLoading.value = false;
		}
	}

	/** Reads the page after the last one, from where the server said it stopped. */
	async function loadMore() {
		if (
			!nextCursor.value ||
			isLoading.value ||
			isLoadingMore.value ||
			error.value
		)
			return;
		const reloadId = latestReload;
		isLoadingMore.value = true;
		try {
			const page = await fetchPage(nextCursor.value);
			if (reloadId === latestReload) appendPage(page);
		} catch (err) {
			if (reloadId === latestReload) error.value = err;
		} finally {
			if (reloadId === latestReload) isLoadingMore.value = false;
		}
	}

	/**
	 * On the Snoozed tab the unread filter hands the agent over to the Active tab
	 * with it on (AC_02.02.04); on the Active tab it switches.
	 */
	function toggleOnlyUnread() {
		if (currentTab.value === ChatListTab.Snoozed) {
			currentTab.value = ChatListTab.Active;
			activeStore.setOnlyUnread(true);
			return;
		}
		activeStore.toggleOnlyUnread();
	}

	watch(
		[
			query,
			() => activeStore.isFilteringUnread,
		],
		() => void reload(),
	);
	// the previews read their threads again themselves; what the search or the
	// unread filter finds on the server is the list's to read again
	onReconnected(() => void reload());
	void reload();

	return {
		// state
		currentTab,
		query,
		threadIds,
		isLoading,
		isLoadingMore,
		error,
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
		toggleOnlyUnread,
		reload,
		loadMore,
	};
});

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(useChatListStore, import.meta.hot));
}
