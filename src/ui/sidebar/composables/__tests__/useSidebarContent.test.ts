import { describe, expect, it, vi } from 'vitest';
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

// The real chats store owns the task feed and the router; the map only needs
// the thread id -> task lookup.
vi.mock('../../../../features/chats/store/chats', () => ({
	useChatsStore: () => ({
		getTaskByThreadId: (id: string) => chatTasksByThreadId[id],
	}),
}));

describe('useSidebarContent', () => {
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

	it('returns null on the chat page when the chat has no task', () => {
		route.name = ChatsRouteName.ChatWindow;
		route.params = {
			threadId: 'closed-thread',
		};
		const { content } = useSidebarContent();

		expect(content.value).toBeNull();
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
