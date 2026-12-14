import { type ComputedRef, computed } from 'vue';
import { type RouteLocationNormalizedLoaded, useRoute } from 'vue-router';
import { useCallsStore } from '../../../features/calls/store/calls';
import { useClosedChatStore } from '../../../features/chats/modules/closed/store/closed-chat';
import { useChatsStore } from '../../../features/chats/store/chats';
import { CallsPageTab } from '../../pages/modules/calls/enums/CallsPageTab.enum';
import { CallsRouteName } from '../../pages/modules/calls/enums/CallsRouteName.enum';
import { ChatsPageTab } from '../../pages/modules/chats/enums/ChatsPageTab.enum';
import { ChatsRouteName } from '../../pages/modules/chats/enums/ChatsRouteName.enum';
import { ContactsPageTab } from '../../pages/modules/contacts/enums/ContactsPageTab.enum';
import { HistoryPageTab } from '../../pages/modules/history/enums/HistoryPageTab.enum';
import TheActiveChatsPanel from '../modules/active-chats/the-active-chats-panel.vue';
import TheCallPanel from '../modules/call/the-call-panel.vue';
import TheChatPanel from '../modules/chat/the-chat-panel.vue';
import TheClosedChatPanel from '../modules/closed-chat/the-closed-chat-panel.vue';
import TheClosedChatsPanel from '../modules/closed-chats/the-closed-chats-panel.vue';
import TheContactsPanel from '../modules/contacts/the-contacts-panel.vue';
import TheHistoryPanel from '../modules/history/the-history-panel.vue';
import TheMissedCallPanel from '../modules/missed-call/the-missed-call-panel.vue';
import TheOfflineMemberPanel from '../modules/offline-member/the-offline-member-panel.vue';
import TheSelfAssignedCallPanel from '../modules/self-assigned-call/the-self-assigned-call-panel.vue';
import type { SidebarContent } from '../types/SidebarContent.types';

// What the sidebar shows on a route, or null when there is nothing to show
// (the call page whose call is already gone).
type SidebarContentResolver = (
	route: RouteLocationNormalizedLoaded,
) => SidebarContent | null;

const sidebarContentByRouteName: Partial<
	Record<string, SidebarContentResolver>
> = {
	[HistoryPageTab.Calls]: () => ({
		component: TheHistoryPanel,
	}),
	[ContactsPageTab.Contacts]: () => ({
		component: TheContactsPanel,
	}),
	[ContactsPageTab.Users]: () => ({
		component: TheContactsPanel,
	}),
	[CallsPageTab.Missed]: () => ({
		component: TheMissedCallPanel,
	}),
	[CallsPageTab.SelfAssigned]: () => ({
		component: TheSelfAssignedCallPanel,
	}),
	[CallsPageTab.Offline]: () => ({
		component: TheOfflineMemberPanel,
	}),
	[ChatsPageTab.Active]: () => ({
		component: TheActiveChatsPanel,
	}),
	[ChatsPageTab.Closed]: () => ({
		component: TheClosedChatsPanel,
	}),
	[ChatsRouteName.ChatWindow]: (route) => {
		const threadId = route.params.threadId as string;
		const chatsStore = useChatsStore();
		const task = chatsStore.getTaskByThreadId(threadId);
		if (task) {
			return {
				component: TheChatPanel,
				props: {
					task,
					threadId,
				},
			};
		}
		// the window shows a Closed chat once the feed is ready and no task backs
		// the thread (ADR-0010); its panel waits for the thread, which carries the
		// contact
		if (!chatsStore.isTaskFeedReady) return null;
		const { thread } = useClosedChatStore(threadId);
		return thread
			? {
					component: TheClosedChatPanel,
					props: {
						contactId: thread.crmContactId || undefined,
					},
				}
			: null;
	},
	[CallsRouteName.CallWindow]: (route) => {
		const call = useCallsStore().getCallById(route.params.callId as string);
		return call
			? {
					component: TheCallPanel,
					props: {
						call,
					},
				}
			: null;
	},
};

export function useSidebarContent(): {
	content: ComputedRef<SidebarContent | null>;
} {
	const route = useRoute();

	const content = computed<SidebarContent | null>(() => {
		const { name } = route;
		if (typeof name !== 'string') return null;
		return sidebarContentByRouteName[name]?.(route) ?? null;
	});

	return {
		content,
	};
}
