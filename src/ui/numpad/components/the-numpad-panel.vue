<template>
	<div
		v-if="numpadStore.isOpen || numpadStore.shownOutboundCallCards.length"
		class="the-numpad-panel"
	>
		<div
			v-if="numpadStore.isOpen"
			class="the-numpad-panel__card"
		>
			<the-numpad @call="onCall" />
		</div>
		<div
			v-for="attempt of numpadStore.shownOutboundCallCards"
			:key="attempt.id"
			class="the-numpad-panel__card"
		>
			<outbound-call-card
				:preview="attempt.preview"
				:status="attempt.status"
				:is-muted="attempt.isMuted"
				:can-toggle-mute="Boolean(attempt.placedCall)"
				@toggle-mute="outboundCallAttemptsStore.toggleMute(attempt.id)"
				@hangup="outboundCallAttemptsStore.hangup(attempt.id)"
				@retry="outboundCallAttemptsStore.retry(attempt.id)"
				@close="outboundCallAttemptsStore.clearAttempt(attempt.id)"
				@back-to-dialpad="onBackToDialpad(attempt.id)"
			/>
		</div>
	</div>
</template>

<script
	setup
	lang="ts"
>
import { useOutboundCallAttemptsStore } from '../../../features/calls/store/outboundCallAttempts';
import OutboundCallCard from '../../call/components/outbound-call-card.vue';
import { useNumpadStore } from '../store/numpad';
import TheNumpad from './the-numpad.vue';

const numpadStore = useNumpadStore();
const outboundCallAttemptsStore = useOutboundCallAttemptsStore();

/**
 * @author Oleksandr Palonnyi
 * The numpad closes as soon as the call is placed (AC_16.01.03); the call's
 * progress is shown by the outbound call card instead
 * [WTEL-WS-13](https://webitel.atlassian.net/browse/WTEL-WS-13)
 */
function onCall(destination: string) {
	numpadStore.close();
	outboundCallAttemptsStore.start(destination);
}

/**
 * @author Oleksandr Palonnyi
 * The card closes and the numpad reopens empty. AC_16.01.05 only says the numpad
 * opens; the number that went unanswered was carried over by the first
 * implementation and is not part of the spec. Done here rather than in the
 * outbound call attempts store, since a `features/` store does not drive `ui/` state
 * [WS-158](https://webitel.atlassian.net/browse/WS-158)
 */
function onBackToDialpad(attemptId: string) {
	outboundCallAttemptsStore.clearAttempt(attemptId);
	numpadStore.open();
}
</script>

<style scoped>
/**
 * @author Oleksandr Palonnyi
 * The Dialer spec places the panel beside the nav without covering it. The offset is
 * the rail's own width plus a gap, so it follows the rail instead of a literal. The
 * spec's 52px is the 48px rail plus 4px (`--spacing-2xs`)
 * [WS-157](https://webitel.atlassian.net/browse/WS-157)
 *
 * The panel stands above the conversation tray, so a card never covers an active
 * call's pill. The Dialer spec sets the gap as `Dialer/Sizes/Root/offset-bottom`
 * (48px); styleguide 26.12.10 still ships that token as 0px, so `app/css/main.css`
 * sets it until the library does
 * [WS-201](https://webitel.atlassian.net/browse/WS-201) [FE][NWS] Плашка вихідного дзвінка перекриває плашку активного дзвінка
 */
.the-numpad-panel {
	position: fixed;
	bottom: var(--wt-ws-dialer-sizes-root-offset-bottom);
	left: calc(var(--wt-navigation-rail-width) + var(--spacing-2xs));
	z-index: 101;
	display: flex;
	align-items: flex-end;
	gap: var(--wt-ws-dialer-sizes-root-gap);
}

.the-numpad-panel__card {
	border-radius: var(--wt-ws-dialer-sizes-root-border-radius);
	background-color: var(--wt-ws-dialer-colors-root-background);
	box-shadow: var(--elevation-10);
}
</style>
