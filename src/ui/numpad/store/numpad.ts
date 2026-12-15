import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { OutboundCallStatus } from '../../../features/calls/enums/OutboundCallStatus.enum';
import { useOutboundCallAttemptsStore } from '../../../features/calls/store/outboundCallAttempts';

const OUTBOUND_CALL_CARD_STATUSES: OutboundCallStatus[] = [
	OutboundCallStatus.Dialing,
	OutboundCallStatus.Ringing,
	OutboundCallStatus.NoAnswer,
];

export const useNumpadStore = defineStore('numpad', () => {
	const outboundCallAttemptsStore = useOutboundCallAttemptsStore();

	const isOpen = ref(false);

	/**
	 * @author Oleksandr Palonnyi
	 * Ids, not a flag: only the cards collapsed together go, so an attempt started
	 * afterwards (from a contact or a table) shows its card at once. An id whose
	 * attempt has since left the list matches nothing, so it is never cleaned up
	 * [WS-201](https://webitel.atlassian.net/browse/WS-201) [FE][NWS] Плашка вихідного дзвінка перекриває плашку активного дзвінка
	 */
	const collapsedAttemptIds = ref<string[]>([]);

	/**
	 * @author Oleksandr Palonnyi
	 * The numpad and the outbound call cards are variants of one card in the design
	 * (hence the `--wt-ws-dialer-*` tokens), so they share the numpad panel. The numpad
	 * stays open beside the cards, since the agent may dial again before the first
	 * attempt is answered; an answered call leaves its card for the active call
	 * window (AC_16.01.06)
	 * [WTEL-WS-13](https://webitel.atlassian.net/browse/WTEL-WS-13)
	 */
	const outboundCallCards = computed(() =>
		outboundCallAttemptsStore.attempts.filter((attempt) =>
			OUTBOUND_CALL_CARD_STATUSES.includes(attempt.status),
		),
	);

	const collapsedOutboundCallCards = computed(() =>
		outboundCallCards.value.filter((attempt) =>
			collapsedAttemptIds.value.includes(attempt.id),
		),
	);

	const shownOutboundCallCards = computed(() =>
		outboundCallCards.value.filter(
			(attempt) => !collapsedAttemptIds.value.includes(attempt.id),
		),
	);

	const hasCollapsedOutboundCallCards = computed(
		() => collapsedOutboundCallCards.value.length > 0,
	);

	function open() {
		isOpen.value = true;
	}

	function close() {
		isOpen.value = false;
	}

	function toggle() {
		if (isOpen.value) {
			close();
		} else {
			open();
		}
	}

	/**
	 * @author Oleksandr Palonnyi
	 * Hides the cards from view only: the calls keep ringing. The numpad's rail button
	 * brings them back with `expandOutboundCallCards`
	 * [WS-201](https://webitel.atlassian.net/browse/WS-201) [FE][NWS] Плашка вихідного дзвінка перекриває плашку активного дзвінка
	 */
	function collapseOutboundCallCards() {
		collapsedAttemptIds.value = outboundCallCards.value.map(({ id }) => id);
	}

	function expandOutboundCallCards() {
		collapsedAttemptIds.value = [];
	}

	return {
		isOpen,
		collapsedOutboundCallCards,
		shownOutboundCallCards,
		hasCollapsedOutboundCallCards,

		open,
		close,
		toggle,
		collapseOutboundCallCards,
		expandOutboundCallCards,
	};
});

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(useNumpadStore, import.meta.hot));
}
