import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';

import { CallsPageTab } from '../../../pages/modules/calls/enums/CallsPageTab.enum';
import { CallsRouteName } from '../../../pages/modules/calls/enums/CallsRouteName.enum';
import { ChatsPageTab } from '../../../pages/modules/chats/enums/ChatsPageTab.enum';
import { ChatsRouteName } from '../../../pages/modules/chats/enums/ChatsRouteName.enum';
import { ContactsPageTab } from '../../../pages/modules/contacts/enums/ContactsPageTab.enum';
import { HistoryPageTab } from '../../../pages/modules/history/enums/HistoryPageTab.enum';
import TheActiveChatsPanel from '../../modules/active-chats/the-active-chats-panel.vue';
import TheCallPanel from '../../modules/call/the-call-panel.vue';
import TheChatPanel from '../../modules/chat/the-chat-panel.vue';
import TheClosedChatPanel from '../../modules/closed-chat/the-closed-chat-panel.vue';
import TheClosedChatsPanel from '../../modules/closed-chats/the-closed-chats-panel.vue';
import TheContactsPanel from '../../modules/contacts/the-contacts-panel.vue';
import TheHistoryPanel from '../../modules/history/the-history-panel.vue';
import TheMissedCallPanel from '../../modules/missed-call/the-missed-call-panel.vue';
import TheOfflineMemberPanel from '../../modules/offline-member/the-offline-member-panel.vue';
import TheSelfAssignedCallPanel from '../../modules/self-assigned-call/the-self-assigned-call-panel.vue';
import { useSidebarContent } from '../useSidebarContent';

const route = reactive<{
	name: string | undefined;
	params: Record<string, string>;
}>({
	name: undefined,
	params: {},
});

vi.mock('vue-router', () => ({
	useRoute: () => route,
}));

const callsById = reactive<Record<string, unknown>>({});

// The real calls store imports the router, which leads back here through the
// layout's sidebar; the map only needs the id -> call lookup.
vi.mock('../../../../features/calls/store/calls', () => ({
	useCallsStore: () => ({
		getCallById: (id: string) => callsById[id],
	}),
}));

const chatTasksByThreadId = reactive<Record<string, unknown>>({});
const chatFeed = reactive({
	isTaskFeedReady: true,
});

// The real chats store owns the task feed and the router; the map only needs
// the thread id -> task lookup and whether the feed is ready.
vi.mock('../../../../features/chats/store/chats', () => ({
	useChatsStore: () => ({
		getTaskByThreadId: (id: string) => chatTasksByThreadId[id],
		get isTaskFeedReady() {
			return chatFeed.isTaskFeedReady;
		},
	}),
}));

const closedThreadsById = reactive<Record<string, unknown>>({});

// The real Closed chat store reads the chat backend; the map only needs the
// thread it has loaded.
vi.mock('../../../../features/chats/modules/closed/store/closed-chat', () => ({
	useClosedChatStore: (id: string) => ({
		thread: closedThreadsById[id] ?? null,
	}),
}));

describe('useSidebarContent', () => {
	beforeEach(() => {
		chatFeed.isTaskFeedReady = true;
		for (const id of Object.keys(chatTasksByThreadId)) {
			delete chatTasksByThreadId[id];
		}
		for (const id of Object.keys(closedThreadsById)) {
			delete closedThreadsById[id];
		}
	});

	it('returns the history panel for the History calls tab', () => {
		route.name = HistoryPageTab.Calls;
		const { content } = useSidebarContent();

		expect(content.value).toEqual({
			component: TheHistoryPanel,
		});
	});

	it('returns the contacts panel for the Contacts tab', () => {
		route.name = ContactsPageTab.Contacts;
		const { content } = useSidebarContent();

		expect(content.value).toEqual({
			component: TheContactsPanel,
		});
	});

	it('returns the contacts panel for the Users tab', () => {
		route.name = ContactsPageTab.Users;
		const { content } = useSidebarContent();

		expect(content.value).toEqual({
			component: TheContactsPanel,
		});
	});

	it('returns the missed call panel for the Calls missed tab', () => {
		route.name = CallsPageTab.Missed;
		const { content } = useSidebarContent();

		expect(content.value).toEqual({
			component: TheMissedCallPanel,
		});
	});

	it('returns the self-assigned call panel for the Calls self-assigned tab', () => {
		route.name = CallsPageTab.SelfAssigned;
		const { content } = useSidebarContent();

		expect(content.value).toEqual({
			component: TheSelfAssignedCallPanel,
		});
	});

	it('returns the offline member panel for the Calls offline tab', () => {
		route.name = CallsPageTab.Offline;
		const { content } = useSidebarContent();

		expect(content.value).toEqual({
			component: TheOfflineMemberPanel,
		});
	});

	it('returns the active chats panel for the Chats active tab', () => {
		route.name = ChatsPageTab.Active;
		const { content } = useSidebarContent();

		expect(content.value).toEqual({
			component: TheActiveChatsPanel,
		});
	});

	it('returns the closed chats panel for the Chats closed tab', () => {
		route.name = ChatsPageTab.Closed;
		const { content } = useSidebarContent();

		expect(content.value).toEqual({
			component: TheClosedChatsPanel,
		});
	});

	it('returns the call panel with the call open on the page', () => {
		const call = {
			id: 'call-1',
		};
		callsById['call-1'] = call;
		route.name = CallsRouteName.CallWindow;
		route.params = {
			callId: 'call-1',
		};
		const { content } = useSidebarContent();

		expect(content.value).toEqual({
			component: TheCallPanel,
			props: {
				call,
			},
		});
	});

	it('returns null on the call page when its call is gone', () => {
		route.name = CallsRouteName.CallWindow;
		route.params = {
			callId: 'gone',
		};
		const { content } = useSidebarContent();

		expect(content.value).toBeNull();
	});

	it('returns the chat panel with the task of the chat open on the page', () => {
		const task = {
			id: 'task-1',
		};
		chatTasksByThreadId['thread-1'] = task;
		route.name = ChatsRouteName.ChatWindow;
		route.params = {
			threadId: 'thread-1',
		};
		const { content } = useSidebarContent();

		expect(content.value).toEqual({
			component: TheChatPanel,
			props: {
				task,
				threadId: 'thread-1',
			},
		});
	});

	it("returns the closed chat panel with the contact picked for a Closed chat's thread", () => {
		closedThreadsById['closed-thread'] = {
			id: 'closed-thread',
			crmContactId: 'contact-7',
		};
		route.name = ChatsRouteName.ChatWindow;
		route.params = {
			threadId: 'closed-thread',
		};
		const { content } = useSidebarContent();

		expect(content.value).toEqual({
			component: TheClosedChatPanel,
			props: {
				contactId: 'contact-7',
			},
		});
	});

	it('returns the closed chat panel with no contact for a thread none was picked for', () => {
		closedThreadsById['closed-thread'] = {
			id: 'closed-thread',
			crmContactId: '',
		};
		route.name = ChatsRouteName.ChatWindow;
		route.params = {
			threadId: 'closed-thread',
		};
		const { content } = useSidebarContent();

		expect(content.value).toEqual({
			component: TheClosedChatPanel,
			props: {
				contactId: undefined,
			},
		});
	});

	it('returns null on the chat page while the Closed chat is not loaded', () => {
		route.name = ChatsRouteName.ChatWindow;
		route.params = {
			threadId: 'closed-thread',
		};
		const { content } = useSidebarContent();

		expect(content.value).toBeNull();
	});

	it('returns null on the chat page while the task feed is not ready', () => {
		chatFeed.isTaskFeedReady = false;
		closedThreadsById['closed-thread'] = {
			id: 'closed-thread',
			crmContactId: 'contact-7',
		};
		route.name = ChatsRouteName.ChatWindow;
		route.params = {
			threadId: 'closed-thread',
		};
		const { content } = useSidebarContent();

		expect(content.value).toBeNull();
	});

	it('turns from the chat panel to the closed chat panel when the task leaves', () => {
		const task = {
			id: 'task-1',
		};
		chatTasksByThreadId['thread-1'] = task;
		closedThreadsById['thread-1'] = {
			id: 'thread-1',
			crmContactId: 'contact-7',
		};
		route.name = ChatsRouteName.ChatWindow;
		route.params = {
			threadId: 'thread-1',
		};
		const { content } = useSidebarContent();
		expect(content.value?.component).toBe(TheChatPanel);

		delete chatTasksByThreadId['thread-1'];

		expect(content.value?.component).toBe(TheClosedChatPanel);
	});

	it('returns null for a route without sidebar content', () => {
		route.name = 'unknown-route';
		const { content } = useSidebarContent();

		expect(content.value).toBeNull();
	});

	it('updates when the route changes', () => {
		route.name = 'unknown-route';
		const { content } = useSidebarContent();
		expect(content.value).toBeNull();

		route.name = HistoryPageTab.Calls;
		expect(content.value?.component).toBe(TheHistoryPanel);
	});
});
