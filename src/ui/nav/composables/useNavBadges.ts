import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { useCallsStore } from '../../../features/calls/store/calls';
import { useChatActiveStore } from '../../../features/chats/modules/chat-previews-list/modules/tabs/store/chat-active';
import type { NavBadgeConfig } from '../types/NavItem.types';

export function useNavBadges() {
	const { newCallsCount } = storeToRefs(useCallsStore());
	// the chats the Active tab counts as unread (its green indicator): a
	// snoozed chat waits on the Snoozed tab and does not call the agent back
	const { unreadCount: unreadChatsCount } = storeToRefs(useChatActiveStore());

	const badgesByRoute = computed<Partial<Record<string, NavBadgeConfig>>>(
		() => ({
			'/calls': {
				variant: 'error',
				count: newCallsCount.value,
			},
			'/chats': {
				variant: 'success',
				count: unreadChatsCount.value,
			},
		}),
	);

	return {
		badgesByRoute,
	};
}
