import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import { OutboundCallStatus } from '../../../../features/calls/enums/OutboundCallStatus.enum';
import type { OutboundCallAttemptView } from '../../../../features/calls/types/OutboundCallAttempt.types';
import { useNavBadges } from '../useNavBadges';

// the real stores pull in the socket client, router and chat SDK on setup —
// the composable only cares about the counters, so the stores are replaced
const newCallsCount = ref(0);
const unreadChatsCount = ref(0);
const collapsedOutboundCallCards = ref<
	Pick<OutboundCallAttemptView, 'id' | 'status'>[]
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

	describe('numpad badge for the collapsed outbound call cards (WS-201)', () => {
		it('has nothing to show while no card is collapsed', () => {
			const { badgesByRoute } = useNavBadges();

			expect(badgesByRoute.value.numpad?.count).toBe(0);
		});

		it('is a green dot while the collapsed call rings and a red one once it is not answered', () => {
			collapsedOutboundCallCards.value = [
				{
					id: 'attempt-1',
					status: OutboundCallStatus.Ringing,
				},
			];
			const { badgesByRoute } = useNavBadges();
			expect(badgesByRoute.value.numpad).toEqual({
				variant: 'online',
				count: 1,
				isDot: true,
			});

			collapsedOutboundCallCards.value = [
				{
					id: 'attempt-1',
					status: OutboundCallStatus.NoAnswer,
				},
			];
			expect(badgesByRoute.value.numpad).toEqual({
				variant: 'busy',
				count: 1,
				isDot: true,
			});
		});

		it('turns red only once none of the collapsed calls rings any more', () => {
			collapsedOutboundCallCards.value = [
				{
					id: 'attempt-1',
					status: OutboundCallStatus.Ringing,
				},
				{
					id: 'attempt-2',
					status: OutboundCallStatus.NoAnswer,
				},
			];
			const { badgesByRoute } = useNavBadges();
			expect(badgesByRoute.value.numpad?.variant).toBe('online');

			collapsedOutboundCallCards.value = [
				{
					id: 'attempt-1',
					status: OutboundCallStatus.NoAnswer,
				},
				{
					id: 'attempt-2',
					status: OutboundCallStatus.Ringing,
				},
			];
			expect(badgesByRoute.value.numpad?.variant).toBe('online');

			collapsedOutboundCallCards.value = [
				{
					id: 'attempt-1',
					status: OutboundCallStatus.NoAnswer,
				},
				{
					id: 'attempt-2',
					status: OutboundCallStatus.NoAnswer,
				},
			];
			expect(badgesByRoute.value.numpad?.variant).toBe('busy');
		});
	});

	it('has no badge for routes without a counter', () => {
		const { badgesByRoute } = useNavBadges();

		expect(badgesByRoute.value['/contacts']).toBeUndefined();
	});
});
