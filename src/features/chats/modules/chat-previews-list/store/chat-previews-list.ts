import type { ISocketMessage } from '@webitel/chat-web-sdk';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref, shallowRef, watch } from 'vue';

import { useChatsSocket } from '../../../composables/useChatsSocket';
import { fetchChatPreviewsList } from '../api/fetchChatPreviewsList';
import { ChatPreviewsListTab } from '../enums/ChatPreviewsListTab.enum';
import { useChatPreviewsStore } from '../modules/previews/store/chat-previews';
import { useChatActiveStore } from '../modules/tabs/store/chat-active';
import { useChatSnoozedStore } from '../modules/tabs/store/chat-snoozed';
import { matchesChatSearch } from '../scripts/matchesChatSearch';
import type {
	ChatPreviewsListCursor,
	ChatPreviewsListPage,
} from '../types/ChatPreviewsList.types';

/**
 * Which tab of the chat list is open and what it shows, with each tab's count
 * for its indicator (US_02.12). The Active tab is the threads the server returned,
 * read a page at a time by cursor, and those a socket event added since
 * (ADR-0046), in the order chat-web-sdk's thread previews keep (ADR-0038).
 *
 * The list is built from two levels below it:
 * - `modules/tabs`: which chats each tab holds (`chat-active`, `chat-snoozed`),
 *   with the Active tab's unread filter and counts;
 * - `modules/previews`: what one item shows for one chat (`chat-previews`,
 *   ADR-0038), whatever tab it is on.
 */
export const useChatPreviewsListStore = defineStore(
	'chat-previews-list',
	() => {
		const previewsStore = useChatPreviewsStore();
		const activeStore = useChatActiveStore();
		const snoozedStore = useChatSnoozedStore();
		const { onReconnected, onThreadMessage } = useChatsSocket();

		const currentTab = ref<ChatPreviewsListTab>(ChatPreviewsListTab.Active);
		const query = ref('');

		// the threads the loaded pages brought, and those a socket event did; a
		// reload replaces only the first. Reassigned, never mutated
		const pageThreadIds = shallowRef<string[]>([]);
		const addedThreadIds = shallowRef<string[]>([]);
		const nextCursor = shallowRef<ChatPreviewsListCursor>();
		const isLoading = ref(false);
		const isLoadingMore = ref(false);
		// the last read failed; reading stops here until the next reload, as the end
		// of the list stays in view and would ask again at once
		// TECH-DEBT(TD-35): shown nowhere
		const error = ref<unknown>(null);
		// bumped by every page that lands, even one that adds no item, so the end of
		// the list is watched afresh
		const loadedPageCount = ref(0);
		const hasMore = computed(() => Boolean(nextCursor.value));

		// only the newest reload's pages may land: a page read for an older search or
		// filter would mix in items it no longer matches
		let latestReload = 0;

		/**
		 * The Active tab's items in the previews' order; under a search only what the
		 * server found.
		 */
		const shownThreadIds = computed(() => {
			const listed = new Set(
				query.value
					? pageThreadIds.value
					: [
							...pageThreadIds.value,
							...addedThreadIds.value,
						],
			);
			return previewsStore.orderedThreadIds.filter((threadId) =>
				listed.has(threadId),
			);
		});

		// the Snoozed tab is every snoozed chat, so it is still searched here
		const currentThreadIds = computed(() =>
			currentTab.value === ChatPreviewsListTab.Snoozed
				? snoozedStore.tasks
						.filter((task) =>
							matchesChatSearch({
								task,
								client: previewsStore.client(task.thread?.id ?? ''),
								query: query.value,
							}),
						)
						.flatMap((task) => task.thread?.id ?? [])
				: shownThreadIds.value.filter(activeStore.matchesUnreadFilter),
		);

		// the indicators count each tab's chats, not what the search or the unread
		// filter leaves of them
		const activeCount = computed(() => activeStore.count);
		const snoozedCount = computed(() => snoozedStore.count);
		const unreadCount = computed(() => activeStore.unreadCount);

		function setTab(tab: ChatPreviewsListTab) {
			currentTab.value = tab;
		}

		function setQuery(value: string) {
			query.value = value.trim();
		}

		function fetchPage(cursor?: ChatPreviewsListCursor) {
			return fetchChatPreviewsList({
				query: query.value,
				onlyUnread: activeStore.isFilteringUnread,
				cursor,
			});
		}

		function appendPage({ threads, nextCursor: cursor }: ChatPreviewsListPage) {
			// the items show with their page: an empty list would ask for the next one
			previewsStore.seedThreads(threads);
			// a thread that moved up can come again on a later page
			const listed = new Set(pageThreadIds.value);
			pageThreadIds.value = [
				...pageThreadIds.value,
				...threads
					.map(({ id }) => id)
					.filter((threadId) => !listed.has(threadId)),
			];
			nextCursor.value = cursor;
			loadedPageCount.value += 1;
		}

		/** Lists a chat something has just happened in, without waiting for its page. */
		function addThread(threadId: string) {
			if (addedThreadIds.value.includes(threadId)) return;
			addedThreadIds.value = [
				...addedThreadIds.value,
				threadId,
			];
		}

		function removeThread(threadId: string) {
			const isOther = (id: string) => id !== threadId;
			pageThreadIds.value = pageThreadIds.value.filter(isOther);
			addedThreadIds.value = addedThreadIds.value.filter(isOther);
		}

		// the socket brings internal and snoozed chats' messages too; a system
		// notice is not something the agent has to see now
		function receiveThreadMessage({ threadId, type }: ISocketMessage) {
			if (type === 'system' || !activeStore.activeThreadIds.includes(threadId))
				return;
			addThread(threadId);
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
				pageThreadIds.value = [];
				appendPage(page);
			} catch (err) {
				// the items shown stay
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
			if (currentTab.value === ChatPreviewsListTab.Snoozed) {
				currentTab.value = ChatPreviewsListTab.Active;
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
		// a chat joins the tab when accepted, transferred to the agent or back from
		// Snoozed, and leaves it when finished or snoozed
		watch(
			() => activeStore.activeThreadIds,
			(threadIds, previousThreadIds) => {
				threadIds
					.filter((threadId) => !previousThreadIds.includes(threadId))
					.forEach(addThread);
				previousThreadIds
					.filter((threadId) => !threadIds.includes(threadId))
					.forEach(removeThread);
			},
		);
		onThreadMessage(receiveThreadMessage);
		// the previews read their threads again themselves; what the search or the
		// unread filter finds on the server is the list's to read again
		onReconnected(() => void reload());
		void reload();

		return {
			// state
			currentTab,
			query,
			pageThreadIds,
			addedThreadIds,
			isLoading,
			isLoadingMore,
			error,
			loadedPageCount,

			// getters
			currentThreadIds,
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
	},
);

if (import.meta.hot) {
	import.meta.hot.accept(
		acceptHMRUpdate(useChatPreviewsListStore, import.meta.hot),
	);
}
