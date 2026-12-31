import type {
	NavigationRailBadge,
	NavigationRailItem,
} from '@webitel/ui-sdk/components/wt-navigation-rail/types/WtNavigationRail';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useNumpadStore } from '../../numpad/store/numpad';
import {
	bottomNavItems,
	NUMPAD_NAV_ITEM_ID,
	topNavItems,
} from '../config/navItems.config';
import { getActiveNavItemId } from '../scripts/getActiveNavItemId';
import type { NavBadgeConfig, NavRailConfig } from '../types/NavItem.types';
import { useNavBadges } from './useNavBadges';

const routeItemIds = [
	...topNavItems,
	...bottomNavItems,
]
	.map(({ id }) => id)
	.filter((id) => id !== NUMPAD_NAV_ITEM_ID);

const toRailBadge = (
	badge?: NavBadgeConfig,
): NavigationRailBadge | undefined =>
	badge?.count
		? {
				value: badge.isDot ? '' : badge.count,
				color: badge.variant,
			}
		: undefined;

export function useWorkspaceNavRail() {
	const route = useRoute();
	const router = useRouter();
	const { badgesByRoute } = useNavBadges();

	const withBadges = (items: NavigationRailItem[]): NavigationRailItem[] =>
		items.map((item) => ({
			...item,
			badge: toRailBadge(badgesByRoute.value[item.id]),
		}));

	const navRail = computed<NavRailConfig>(() => ({
		topItems: withBadges(topNavItems),
		bottomItems: withBadges(bottomNavItems),
		activeItemId: getActiveNavItemId(route.path, routeItemIds),
	}));

	/**
	 * @author Oleksandr Palonnyi
	 * With outbound call cards collapsed (the rail button carries a badge), the button
	 * brings them back instead of the numpad; otherwise it opens or closes the numpad
	 * [WS-201](https://webitel.atlassian.net/browse/WS-201) [FE][NWS] Плашка вихідного дзвінка перекриває плашку активного дзвінка
	 */
	const onNumpadSelect = (): void => {
		const numpadStore = useNumpadStore();
		if (numpadStore.hasCollapsedOutboundCallCards) {
			numpadStore.expandOutboundCallCards();
		} else {
			numpadStore.toggle();
		}
	};

	const onNavSelect = ({ id }: Pick<NavigationRailItem, 'id'>): void => {
		if (id === NUMPAD_NAV_ITEM_ID) {
			onNumpadSelect();
			return;
		}

		router.push(id);
	};

	return {
		navRail,
		onNavSelect,
	};
}
