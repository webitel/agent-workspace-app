import { storeToRefs } from 'pinia';
import { computed } from 'vue';

import { OutboundCallStatus } from '../../../features/calls/enums/OutboundCallStatus.enum';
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

	/**
	 * @author Oleksandr Palonnyi
	 * A dot without a number (DES-888): green while a collapsed call still rings, red
	 * once it ends in No answer. The design shows one card only; with several, one
	 * still ringing keeps the dot green
	 * [WS-201](https://webitel.atlassian.net/browse/WS-201) [FE][NWS] Плашка вихідного дзвінка перекриває плашку активного дзвінка
	 */
	const numpadBadge = computed<NavBadgeConfig>(() => ({
		variant: collapsedOutboundCallCards.value.every(
			({ status }) => status === OutboundCallStatus.NoAnswer,
		)
			? 'busy'
			: 'online',
		count: collapsedOutboundCallCards.value.length,
		isDot: true,
	}));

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
			[NUMPAD_NAV_ITEM_ID]: numpadBadge.value,
		}),
	);

	return {
		badgesByRoute,
	};
}
