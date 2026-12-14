import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { ChatListTab } from '../enums/ChatListTab.enum';
import { matchesChatSearch } from '../scripts/matchesChatSearch';
import { useChatActiveStore } from './chat-active';
import { useChatSnoozedStore } from './chat-snoozed';

/**
 * Which tab of the chat list is open and what it shows, with each tab's count
 * for its indicator (US_02.12): the tab's chats, narrowed by the search.
 */
export const useChatListStore = defineStore('chat-list', () => {
	const activeStore = useChatActiveStore();
	const snoozedStore = useChatSnoozedStore();

	const currentTab = ref<ChatListTab>(ChatListTab.Active);
	const query = ref('');

	const tabTasks = computed(() =>
		currentTab.value === ChatListTab.Snoozed
			? snoozedStore.tasks
			: activeStore.tasks,
	);

	const currentTasks = computed(() =>
		tabTasks.value.filter((task) => matchesChatSearch(task, query.value)),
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
});

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(useChatListStore, import.meta.hot));
}
