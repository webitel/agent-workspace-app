import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { useChatsStore } from '../../../../../store/chats';
import { useChatPreviewsStore } from '../../previews/store/chat-previews';
import { useChatSnoozedStore } from './chat-snoozed';

/**
 * The Active tab's chats: every chat the agent has accepted and not snoozed, or
 * the unread ones when the filter is on (AC_02.01.04). The chats themselves
 * belong to the task feed, which `chats` owns; this store is what the Active
 * tab makes of them.
 *
 * Paging on scroll (AC_02.01.02) is deliberately not here yet; the list is every
 * active chat the task feed carries.
 */
export const useChatActiveStore = defineStore('chat-active', () => {
	const chatsStore = useChatsStore();
	const previewsStore = useChatPreviewsStore();
	const snoozedStore = useChatSnoozedStore();

	const onlyUnread = ref(false);

	// a chat is on exactly one tab, so a snoozed one is not here
	const activeTasks = computed(() =>
		chatsStore.chatTaskList.filter(
			(task) => !snoozedStore.isSnoozed(task.thread?.id ?? ''),
		),
	);

	// a chosen filter only filters once the counts are there (`chat-previews`,
	// ADR-0038): before that, "nothing is unread" would be a gap and not a
	// fact, and the filter would empty the list for no reason
	const isFilteringUnread = computed(
		() => onlyUnread.value && previewsStore.hasUnreadData,
	);

	const unreadTasks = computed(() =>
		activeTasks.value.filter((task) =>
			previewsStore.isUnread(task.thread?.id ?? ''),
		),
	);

	// KNOWN-ISSUE(KI-17, WS-55): no paging on scroll (AC_02.01.02)
	const tasks = computed(() =>
		isFilteringUnread.value ? unreadTasks.value : activeTasks.value,
	);

	// the tab's indicator counts its chats, not what the unread filter leaves
	const count = computed(() => activeTasks.value.length);

	/**
	 * Zero while there is no unread data, so the indicator stays out of sight
	 * rather than claiming nothing is unread.
	 */
	const unreadCount = computed(() =>
		previewsStore.hasUnreadData ? unreadTasks.value.length : 0,
	);

	function toggleOnlyUnread() {
		onlyUnread.value = !onlyUnread.value;
	}

	function setOnlyUnread(value: boolean) {
		onlyUnread.value = value;
	}

	return {
		// state
		onlyUnread,

		// getters
		isFilteringUnread,
		tasks,
		count,
		unreadCount,

		// actions
		toggleOnlyUnread,
		setOnlyUnread,
	};
});

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(useChatActiveStore, import.meta.hot));
}
