import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import { useNavBadges } from '../useNavBadges';

// the real stores pull in the socket client, router and chat SDK on setup —
// the composable only cares about the counters, so the stores are replaced
const newCallsCount = ref(0);
const unreadChatsCount = ref(0);
const collapsedOutboundCallCards = ref<
	{
		id: string;
	}[]
>([]);

vi.mock('../../../../features/calls/store/calls', () => ({
	useCallsStore: () => ({
		newCallsCount,
	}),
}));
vi.mock(
	'../../../../features/chats/modules/chat-previews-list/modules/tabs/store/chat-active',
	() => ({
		useChatActiveStore: () => ({
			unreadCount: unreadChatsCount,
		}),
	}),
);

vi.mock('../../../numpad/store/numpad', () => ({
	useNumpadStore: () => ({
		collapsedOutboundCallCards,
	}),
}));

describe('useNavBadges', () => {
	beforeEach(() => {
		newCallsCount.value = 0;
		unreadChatsCount.value = 0;
		collapsedOutboundCallCards.value = [];
	});

	it('maps store counters to route badges', () => {
		newCallsCount.value = 3;
		unreadChatsCount.value = 5;

		const { badgesByRoute } = useNavBadges();

		expect(badgesByRoute.value['/calls']).toEqual({
			variant: 'error',
			count: 3,
		});
		expect(badgesByRoute.value['/chats']).toEqual({
			variant: 'success',
			count: 5,
		});
	});

	it('updates badges when store counters change', () => {
		const { badgesByRoute } = useNavBadges();

		newCallsCount.value = 7;
		unreadChatsCount.value = 2;

		expect(badgesByRoute.value['/calls']?.count).toBe(7);
		expect(badgesByRoute.value['/chats']?.count).toBe(2);
	});

	it('counts the collapsed outbound call cards on the numpad item (WS-201)', () => {
		const { badgesByRoute } = useNavBadges();
		expect(badgesByRoute.value.numpad?.count).toBe(0);

		collapsedOutboundCallCards.value = [
			{
				id: 'attempt-1',
			},
		];

		expect(badgesByRoute.value.numpad).toEqual({
			variant: 'success',
			count: 1,
		});
	});

	it('has no badge for routes without a counter', () => {
		const { badgesByRoute } = useNavBadges();

		expect(badgesByRoute.value['/contacts']).toBeUndefined();
	});
});
