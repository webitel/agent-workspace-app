import type {
	NavigationRailBadge,
	NavigationRailItem,
} from '@webitel/ui-sdk/components/wt-navigation-rail/types/WtNavigationRail';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useHotkey } from '../../hotkeys/composables/useHotkey';
import { HotkeyAction } from '../../hotkeys/enums/HotkeyAction.enum';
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
				value: badge.count,
				severity: badge.variant,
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

	const onNavSelect = ({ id }: Pick<NavigationRailItem, 'id'>): void => {
		if (id === NUMPAD_NAV_ITEM_ID) {
			useNumpadStore().toggle();
			return;
		}

		router.push(id);
	};

	/**
	 * @author Polina Sukhorukova
	 * Alt+N does what the rail's numpad item does, wherever the agent is
	 * [WS-164](https://webitel.atlassian.net/browse/WS-164)
	 */
	useHotkey(HotkeyAction.ToggleNumpad, () => useNumpadStore().toggle());

	return {
		navRail,
		onNavSelect,
	};
}
