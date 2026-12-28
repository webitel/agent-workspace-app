import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { ChatPreviewsListTab } from '../enums/ChatPreviewsListTab.enum';
import { useChatPreviewsStore } from '../modules/previews/store/chat-previews';
import { useChatActiveStore } from '../modules/tabs/store/chat-active';
import { useChatSnoozedStore } from '../modules/tabs/store/chat-snoozed';
import { matchesChatSearch } from '../scripts/matchesChatSearch';

/**
 * Which tab of the chat list is open and what it shows, with each tab's count
 * for its indicator (US_02.12): the tab's chats, narrowed by the search.
 *
 * The list is built from two levels below it:
 * - `modules/tabs`: which chats each tab holds (`chat-active`, `chat-snoozed`),
 *   with the Active tab's unread filter and counts;
 * - `modules/previews`: what one row shows for one chat, its last message and
 *   unread count (`chat-previews`, ADR-0038), whatever tab it is on.
 */
export const useChatPreviewsListStore = defineStore(
	'chat-previews-list',
	() => {
		const activeStore = useChatActiveStore();
		const snoozedStore = useChatSnoozedStore();
		const previewsStore = useChatPreviewsStore();

		const currentTab = ref<ChatPreviewsListTab>(ChatPreviewsListTab.Active);
		const query = ref('');

		const tabTasks = computed(() =>
			currentTab.value === ChatPreviewsListTab.Snoozed
				? snoozedStore.tasks
				: activeStore.tasks,
		);

		const currentTasks = computed(() =>
			tabTasks.value.filter((task) =>
				matchesChatSearch({
					task,
					client: previewsStore.client(task.thread?.id ?? ''),
					query: query.value,
				}),
			),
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

		return {
			// state
			currentTab,
			query,

			// getters
			currentTasks,
			activeCount,
			snoozedCount,
			unreadCount,

			// actions
			setTab,
			setQuery,
			toggleOnlyUnread,
		};
	},
);

if (import.meta.hot) {
	import.meta.hot.accept(
		acceptHMRUpdate(useChatPreviewsListStore, import.meta.hot),
	);
}
