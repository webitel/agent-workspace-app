import type { NavigationRailItem } from '@webitel/ui-sdk/components/wt-navigation-rail/types/WtNavigationRail';
import type { BadgeColor } from '@webitel/ui-sdk/enums';

export type NavBadgeVariant = Extract<
	BadgeColor,
	'error' | 'success' | 'online' | 'busy'
>;

export interface NavBadgeConfig {
	variant: NavBadgeVariant;
	/** A zero count hides the badge */
	count: number;
	/** Shows the badge as a dot, without its count */
	isDot?: boolean;
}

export interface NavRailConfig {
	topItems: NavigationRailItem[];
	bottomItems: NavigationRailItem[];
	activeItemId: string;
}
