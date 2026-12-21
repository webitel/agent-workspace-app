import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

type FakeTask = {
	id: number;
	displayName?: string;
	displayNumber?: string;
	thread?: {
		id: string;
	};
};

const chatTaskList = ref<FakeTask[]>([]);
vi.mock('../../../../store/chats', () => ({
	useChatsStore: () => ({
		get chatTaskList() {
			return chatTaskList.value;
		},
	}),
}));

const activeTasks = ref<FakeTask[]>([]);
const activeUnreadCount = ref(0);
const setOnlyUnreadMock = vi.fn();
const toggleOnlyUnreadMock = vi.fn();
vi.mock('../../modules/tabs/store/chat-active', () => ({
	useChatActiveStore: () => ({
		get tasks() {
			return activeTasks.value;
		},
		get count() {
			return activeTasks.value.length;
		},
		get unreadCount() {
			return activeUnreadCount.value;
		},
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

// each chat's client as the read of the listed chats gave it, by thread id
const clients = ref<Record<string, unknown>>({});
vi.mock('../../modules/previews/store/chat-previews', () => ({
	useChatPreviewsStore: () => ({
		client: (threadId: string) => clients.value[threadId],
	}),
}));

import { ChatPreviewsListTab } from '../../enums/ChatPreviewsListTab.enum';
import { useChatPreviewsListStore } from '../chat-previews-list';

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

describe('chat-previews-list store', () => {
	beforeEach(() => {
		setOnlyUnreadMock.mockClear();
		toggleOnlyUnreadMock.mockClear();
		chatTaskList.value = [];
		snoozedTasks.value = [];
		activeTasks.value = [];
		activeUnreadCount.value = 0;
		setActivePinia(createPinia());
	});

	// the store's watcher reads the shared task list, so a store left running
	// would keep calling the shared sync mock from every later test
	afterEach(() => {
		useChatPreviewsListStore().$dispose();
	});

	describe('tabs', () => {
		it('opens on the Active tab', () => {
			expect(useChatPreviewsListStore().currentTab).toBe(
				ChatPreviewsListTab.Active,
			);
		});

		it('shows the active chats on the Active tab', () => {
			activeTasks.value = buildChats(2);
			snoozedTasks.value = buildChats(1, 9);
			const store = useChatPreviewsListStore();

			expect(idsOf(store.currentTasks)).toEqual([
				1,
				2,
			]);
		});

		it('shows the snoozed chats on the Snoozed tab', () => {
			activeTasks.value = buildChats(1);
			snoozedTasks.value = buildChats(1, 9);
			const store = useChatPreviewsListStore();

			store.setTab(ChatPreviewsListTab.Snoozed);

			expect(idsOf(store.currentTasks)).toEqual([
				9,
			]);
		});
	});

	describe('search', () => {
		beforeEach(() => {
			activeTasks.value = [
				{
					id: 1,
					displayName: 'Jane Doe',
					displayNumber: '@jane',
				},
				{
					id: 2,
					displayName: 'John Smith',
					displayNumber: '@john',
				},
			];
			snoozedTasks.value = [
				{
					id: 9,
					displayName: 'Janet Smith',
				},
			];
		});

		afterEach(() => {
			clients.value = {};
		});

		// WS-239: the row shows the client's username, so it can be searched
		it('finds a chat by its client’s username once the chat is read', () => {
			activeTasks.value = [
				{
					id: 3,
					displayName: 'Ira Kuhar',
					displayNumber: '592951161',
					thread: {
						id: 't3',
					},
				},
			];
			clients.value = {
				t3: {
					sub: '592951161',
					type: 'telegram',
					username: 'irakuhar',
					name: 'Ira Kuhar',
				},
			};
			const store = useChatPreviewsListStore();

			store.setQuery('irakuh');

			expect(idsOf(store.currentTasks)).toEqual([
				3,
			]);
		});

		it('narrows the tab to the chats whose client matches', () => {
			const store = useChatPreviewsListStore();

			store.setQuery('jane');

			expect(idsOf(store.currentTasks)).toEqual([
				1,
			]);
		});

		it('trims what was typed', () => {
			const store = useChatPreviewsListStore();

			store.setQuery('  john ');

			expect(store.query).toBe('john');
			expect(idsOf(store.currentTasks)).toEqual([
				2,
			]);
		});

		it('searches the Snoozed tab too', () => {
			const store = useChatPreviewsListStore();
			store.setTab(ChatPreviewsListTab.Snoozed);

			store.setQuery('janet');

			expect(idsOf(store.currentTasks)).toEqual([
				9,
			]);
		});

		it('lists the whole tab again once the search is cleared', () => {
			const store = useChatPreviewsListStore();
			store.setQuery('jane');

			store.setQuery('');

			expect(idsOf(store.currentTasks)).toEqual([
				1,
				2,
			]);
		});

		// the indicator is the tab's chat count, not what the search leaves of it
		it('does not change the tab indicators', () => {
			const store = useChatPreviewsListStore();

			store.setQuery('jane');

			expect(store.activeCount).toBe(2);
			expect(store.snoozedCount).toBe(1);
		});
	});

	describe('unread filter', () => {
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

	describe('tab indicators', () => {
		it('counts the chats of each tab', () => {
			activeTasks.value = buildChats(3);
			snoozedTasks.value = buildChats(2, 9);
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
