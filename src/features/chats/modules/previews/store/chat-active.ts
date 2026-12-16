import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { Task } from 'webitel-sdk';

import { useChatsStore } from '../../../store/chats';
import { useChatPreviewsStore } from './chat-previews';
import { useChatSnoozedStore } from './chat-snoozed';

/**
 * The Active tab's chats: every chat the agent has accepted and not snoozed, or
 * the unread ones when the filter is on (AC_02.01.04). The chats themselves
 * belong to the task feed, which `chats` owns; this store is what the Active
 * tab makes of them. Which of them are on screen, and in what order, is the
 * pages `chat-list` has read (ADR-0039).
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

	/**
	 * The toggle exists once the listed chats' unread counts have been read (see
	 * `chat-previews`, ADR-0038): before that, "nothing is unread" would be a
	 * gap and not a fact, and the filter would empty the list for no reason.
	 */
	const isUnreadFilterAvailable = computed(() => previewsStore.hasUnreadData);

	// a chosen filter without data would empty the list for no reason
	const isFilteringUnread = computed(
		() => onlyUnread.value && isUnreadFilterAvailable.value,
	);

	const isUnread = (task: {
		thread?: {
			id?: string;
		};
	}) => previewsStore.isUnread(task.thread?.id ?? '');

	const activeTaskByThreadId = computed<Map<string, Task>>(
		() =>
			new Map(
				activeTasks.value.map((task) => [
					task.thread?.id ?? '',
					task,
				]),
			),
	);

	// an internal chat has no task and an offered one is not listed yet, so a
	// loaded thread of either finds nothing and is not shown
	const findActiveTask = (threadId: string) =>
		activeTaskByThreadId.value.get(threadId);

	// the server read the unread threads; a chat read since stays out of sight
	const matchesUnreadFilter = (task: Task) =>
		!isFilteringUnread.value || isUnread(task);

	// the tab's indicator counts its chats, not what the unread filter leaves
	const count = computed(() => activeTasks.value.length);

	/**
	 * Zero while there is no unread data, so the indicator stays out of sight
	 * rather than claiming nothing is unread.
	 */
	const unreadCount = computed(() =>
		isUnreadFilterAvailable.value
			? activeTasks.value.filter(isUnread).length
			: 0,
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
		isUnreadFilterAvailable,
		isFilteringUnread,
		count,
		unreadCount,
		findActiveTask,
		matchesUnreadFilter,

		// actions
		toggleOnlyUnread,
		setOnlyUnread,
	};
});

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(useChatActiveStore, import.meta.hot));
}
