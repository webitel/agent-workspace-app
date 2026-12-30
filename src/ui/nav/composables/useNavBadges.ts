import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { useCallsStore } from '../../../features/calls/store/calls';
import { useChatActiveStore } from '../../../features/chats/modules/chat-previews-list/modules/tabs/store/chat-active';
import { useNumpadStore } from '../../numpad/store/numpad';
import { NUMPAD_NAV_ITEM_ID } from '../config/navItems.config';
import type { NavBadgeConfig } from '../types/NavItem.types';

export function useNavBadges() {
	const { newCallsCount } = storeToRefs(useCallsStore());
	// the chats the Active tab counts as unread (its green indicator): a
	// snoozed chat waits on the Snoozed tab and does not call the agent back
	const { unreadCount: unreadChatsCount } = storeToRefs(useChatActiveStore());
	const { collapsedOutboundCallCards } = storeToRefs(useNumpadStore());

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
			/**
			 * @author Oleksandr Palonnyi
			 * TEMPORARY: the badge's look waits for its design (DES-888); until then it is
			 * the rail's ordinary counter of the collapsed outbound call cards. Replace it
			 * once the design lands
			 * [WS-201](https://webitel.atlassian.net/browse/WS-201) [FE][NWS] Плашка вихідного дзвінка перекриває плашку активного дзвінка
			 */
			[NUMPAD_NAV_ITEM_ID]: {
				variant: 'success',
				count: collapsedOutboundCallCards.value.length,
			},
		}),
	);

	return {
		badgesByRoute,
	};
}
