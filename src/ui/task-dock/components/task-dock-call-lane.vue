<template>
    <div class="task-dock-call-lane">
        <the-numpad-panel ref="numpadPanel" />
        <transfer-popup v-if="callTransferPopupStore.isOpenTransferPopup" />
        <!-- KNOWN-ISSUE(KI-53, WS-95): no cancel for a consult -->
        <bridge-popup
            v-if="bridgeCallId !== null"
            :call-id="bridgeCallId"
            @close="bridgeCallId = null"
        />

        <div class="task-dock-call-lane__container">
            <template
                v-for="windowedCall in windowedCalls"
                :key="windowedCall.id"
            >
                <active-call-tray-entry
                    v-if="windowedCall.isActive"
                    :preview="windowedCall.preview"
                    :expanded="taskDockStore.expandedCallId === windowedCall.id"
                    :outside-click-ignored-targets="outsideClickIgnoredTargets"
                    :can-bridge="windowedCall.canBridge"
                    @update:expanded="onCallExpandedUpdate(windowedCall.id, $event)"
                    @open-full-view="openCallWindow(windowedCall.id)"
                    @toggle-mute="callsStore.toggleMute(windowedCall.id)"
                    @toggle-hold="callsStore.toggleHold(windowedCall.id)"
                    @transfer="callTransferPopupStore.open(windowedCall.id)"
                    @bridge="bridgeCallId = windowedCall.id"
                    @hangup="onHangup(windowedCall.id)"
                    @send-digit="callsStore.sendDtmf(windowedCall.id, $event)"
                />
                <post-processing-call-bar
                    v-else-if="windowedCall.task"
                    :preview="windowedCall.preview"
                    :task="windowedCall.task"
                    @open-full-view="openCallWindow(windowedCall.id)"
                />
            </template>
        </div>

        <div
            v-if="ringingConsultCards.length"
            class="task-dock-call-lane__consult-cards"
        >
            <outbound-call-card
                v-for="consultCall in ringingConsultCards"
                :key="consultCall.id"
                class="task-dock-call-lane__consult-card"
                :preview="consultCall.preview"
                :status="OutboundCallStatus.Ringing"
                :is-muted="consultCall.isMuted"
                :can-toggle-mute="true"
                @toggle-mute="callsStore.toggleMute(consultCall.id)"
                @hangup="callsStore.hangup(consultCall.id)"
            />
        </div>
    </div>
</template>

<script
    setup
    lang="ts"
>
import { computed, ref, useTemplateRef } from 'vue';
import { useRouter } from 'vue-router';

import { OutboundCallStatus } from '../../../features/calls/enums/OutboundCallStatus.enum';
import { canTransferCall } from '../../../features/calls/scripts/canTransferCall';
import { isActiveCall } from '../../../features/calls/scripts/isActiveCall';
import { toActiveCallContent } from '../../../features/calls/scripts/toActiveCallContent';
import { toOutboundCallPreview } from '../../../features/calls/scripts/toOutboundCallPreview';
import { useCallsStore } from '../../../features/calls/store/calls';
import OutboundCallCard from '../../call/components/outbound-call-card.vue';
import BridgePopup from '../../call/modules/bridge/components/bridge-popup.vue';
import ActiveCallTrayEntry from '../../call/modules/call-dock/components/active-call-tray-entry.vue';
import PostProcessingCallBar from '../../call/modules/call-dock/components/post-processing-call-bar.vue';
import type { ActiveCallContent } from '../../call/modules/call-dock/types/ActiveCallContent.types';
import TransferPopup from '../../call/modules/transfer/components/transfer-popup.vue';
import { useCallTransferPopupStore } from '../../call/modules/transfer/store/callTransferPopup';
import { useHotkey } from '../../hotkeys/composables/useHotkey';
import { HotkeyAction } from '../../hotkeys/enums/HotkeyAction.enum';
import TheNumpadPanel from '../../numpad/components/the-numpad-panel.vue';
import { useNumpadStore } from '../../numpad/store/numpad';
import { CallsRouteName } from '../../pages/modules/calls/enums/CallsRouteName.enum';
import { useTaskDockStore } from '../store/task-dock';

const numpadPanel = useTemplateRef('numpadPanel');

/**
 * @author Oleksandr Palonnyi
 * The array holds the ref itself, not its value: the tray entry resolves it on each
 * click, so the panel counts whether it was mounted before or after the entry. The
 * lane renders both, so it is the one to say the numpad belongs to the dock's area
 * [WS-155](https://webitel.atlassian.net/browse/WS-155) [NWS][FE] Відкривати плажку активного дзвінка в розгорнутому стані після прийняття вихідного дзвінка
 */
const outsideClickIgnoredTargets = [
	numpadPanel,
];

const taskDockStore = useTaskDockStore();
const numpadStore = useNumpadStore();
const router = useRouter();
const callsStore = useCallsStore();
const callTransferPopupStore = useCallTransferPopupStore();

/**
 * @author Oleksandr Palonnyi
 * the dock is the only place that opens the bridge popup, and the popup needs
 * nothing but the call it was opened from, so that id is local state passed
 * down, not a store. A second opener (the call window's top bar) would have to
 * share it, as the transfer popup does, and this becomes a store then
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
// TECH-DEBT(TD-12): no bridge icon here
const bridgeCallId = ref<string | null>(null);

/**
 * @author Oleksandr Palonnyi
 * AC_14.02.07: bridging needs two calls to join, so the icon shows only while
 * the agent has more than one Active call
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
const hasMultipleActiveCalls = computed(
	() => callsStore.activeCalls.length > 1,
);

/**
 * @author Oleksandr Palonnyi
 * the icon is offered on the live call only: a Consult call bridged from the
 * held original did not hand the client over to the other agent, the call just
 * ended. Bridging from the live call is the one expected to work, still to
 * confirm on a live instance
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
// KNOWN-ISSUE(KI-54, WS-95): unverified on a live call
const canBridgeFrom = (preview: ActiveCallContent): boolean =>
	hasMultipleActiveCalls.value && !preview.isHold;

// Every call with a Call window, so an agent who left one during post-processing
// has a way back to it (AC_13.02.04). An ended call is still listed only while
// its task is in post-processing.
const windowedCalls = computed(() =>
	callsStore.windowedCalls.map((call) => {
		const preview = toActiveCallContent(call);

		return {
			id: call.id,
			preview,
			isActive: isActiveCall(call),
			canBridge: canBridgeFrom(preview),
			task: call.task,
		};
	}),
);

/**
 * @author Oleksandr Palonnyi
 * a ringing Consult call is no Active call and has no outbound attempt (one
 * starts only when the agent dials a number), so nothing else shows it until
 * the destination answers. it reuses the outbound call card; No answer and retry are not
 * offered, the card goes when the call ends
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
const ringingConsultCards = computed(() =>
	callsStore.ringingConsultCalls.map((call) => ({
		id: call.id,
		preview: toOutboundCallPreview(call.displayNumber, call),
		isMuted: Boolean(call.muted),
	})),
);

/**
 * @author Oleksandr Palonnyi
 * The agent expanding a pill takes the space the numpad panel shares with it: the
 * numpad closes and the outbound call cards collapse, their calls still ringing.
 * Only the agent's own click does this: the pill expanding any other way (WS-155
 * expands it by itself on an answer) leaves the numpad open
 * [WS-201](https://webitel.atlassian.net/browse/WS-201) [FE][NWS] Плашка вихідного дзвінка перекриває плашку активного дзвінка
 */
function onCallExpandedUpdate(callId: string, isExpanded: boolean): void {
	taskDockStore.setCallExpanded(callId, isExpanded);
	if (!isExpanded) return;

	numpadStore.close();
	numpadStore.collapseOutboundCallCards();
}

function onHangup(callId: string): void {
	taskDockStore.setCallExpanded(callId, false);
	callsStore.hangup(callId);
}

function openCallWindow(callId: string) {
	router.push({
		name: CallsRouteName.CallWindow,
		params: {
			callId,
		},
	});
}

/**
 * @author Polina Sukhorukova
 * The call the dock's hotkeys act on: the live call, the Active call not on
 * hold, of which the app keeps at most one; with none live, the only call on
 * hold, so Alt+E still ends a call the agent has put on hold (BA). With several
 * on hold and none live there is no telling which one is meant, and there is
 * none. A call still ringing out is never one (an outbound attempt, a Consult
 * call not yet answered)
 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
 */
const dockHotkeyCall = computed(() => {
	const { activeCalls } = callsStore;
	const liveCall = activeCalls.find((call) => !call.isHold);
	if (liveCall) return liveCall;

	return activeCalls.length === 1 ? activeCalls[0] : undefined;
});

/**
 * @author Polina Sukhorukova
 * The dock stands in for the call hotkeys while the central area shows no call
 * or chat window that takes them: Alt+E, Alt+M, Alt+H and Alt+T act on
 * `dockHotkeyCall`, as its pill's buttons do. Fallbacks, so an open window always comes first
 * (ADR-0033)
 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
 */
const fallbackOptions = {
	fallback: true,
};
useHotkey(
	HotkeyAction.End,
	() => {
		if (dockHotkeyCall.value) onHangup(dockHotkeyCall.value.id);
	},
	fallbackOptions,
);
useHotkey(
	HotkeyAction.ToggleMute,
	() => {
		if (dockHotkeyCall.value) callsStore.toggleMute(dockHotkeyCall.value.id);
	},
	fallbackOptions,
);
useHotkey(
	HotkeyAction.ToggleHold,
	() => {
		if (dockHotkeyCall.value) callsStore.toggleHold(dockHotkeyCall.value.id);
	},
	fallbackOptions,
);
// toggles, like cc-workspaces: a popup open for any call is closed
useHotkey(
	HotkeyAction.ToggleTransfer,
	() => {
		const call = dockHotkeyCall.value;
		if (callTransferPopupStore.isOpenTransferPopup) {
			callTransferPopupStore.close();
		} else if (call && canTransferCall(call)) {
			callTransferPopupStore.open(call.id);
		}
	},
	fallbackOptions,
);
</script>

<style scoped>
.task-dock-call-lane {
    display: flex;
    flex-direction: column-reverse;
    align-items: flex-start;
}

/**
 * @author Oleksandr Palonnyi
 * TECH-DEBT(TD-34): in a narrow layout the entries shrink but their cards do not,
 * so several calls overlap or are clipped by the layout
 * [WS-225](https://webitel.atlassian.net/browse/WS-225) [FE][NWS] Conversation tray не відповідає макету
 */
.task-dock-call-lane__container {
    display: flex;
    flex-direction: row;
    align-items: flex-end;
    gap: var(--spacing-xs);
}

/**
 * @author Oleksandr Palonnyi
 * the outbound call card is 436px tall, taller than the dock strip, so in the
 * lane's flow it is not shown. it floats like the numpad panel's cards do, one
 * layer below them so an open numpad stays on top
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
.task-dock-call-lane__consult-cards {
    position: fixed;
    bottom: var(--spacing-xl);
    left: var(--spacing-xl);
    z-index: 100;
    display: flex;
    align-items: flex-end;
    gap: var(--wt-ws-dialer-sizes-root-gap);
}

.task-dock-call-lane__consult-card {
    box-shadow: var(--elevation-10);
}
</style>
