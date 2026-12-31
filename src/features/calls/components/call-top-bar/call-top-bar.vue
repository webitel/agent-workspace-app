<template>
	<task-top-bar
		class="call-top-bar"
		:name="preview.number"
		:subtitle="preview.queueName"
		:subtitle-label="t('objects.queue.queue')"
	>
		<template #leading>
			<wt-icon
				v-if="isOffered"
				:color="IconColor.INFO"
				icon="bell"
			/>
			<wt-icon
				v-else
        :color="IconColor.SUCCESS"
				icon="ws-chat-clock"
			/>
		</template>

		<template #name-append>
			<wt-copy-action
				v-if="copyableNumber"
				:value="copyableNumber"
				color="info"
				size="sm"
			/>
		</template>

		<template #status>
			<post-processing-timer
				v-if="postProcessingTask"
				:task="postProcessingTask"
			/>
		</template>

		<template #actions>
			<task-top-bar-offer-actions
				v-if="isOffered"
				:pending="offersStore.pendingAction(call.id)"
				@accept="offersStore.accept(call.id)"
				@decline="offersStore.decline(call.id)"
			/>
			<call-top-bar-actions
				v-else-if="isConnected"
					@transfer="emit('transfer')"
				:call="call"
			/>
		</template>
	</task-top-bar>
</template>

<script setup lang="ts">
import { IconColor } from '@webitel/ui-sdk/enums';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Call } from 'webitel-sdk';
import { useCallTransferPopupStore } from '../../../../ui/call/modules/transfer/store/callTransferPopup';
import { useHotkey } from '../../../../ui/hotkeys/composables/useHotkey';
import { HotkeyAction } from '../../../../ui/hotkeys/enums/HotkeyAction.enum';
import { useOffersStore } from '../../../../ui/notifications/modules/offers/store/offers';
import TaskTopBar from '../../../../ui/task-top-bar/task-top-bar.vue';
import TaskTopBarOfferActions from '../../../../ui/task-top-bar/task-top-bar-offer-actions.vue';
import PostProcessingTimer from '../../../processing/components/post-processing-timer.vue';
import { useProcessingStore } from '../../../processing/store/processing';
import { canTransferCall } from '../../scripts/canTransferCall';
import { isActiveCall } from '../../scripts/isActiveCall';
import { toActiveCallContent } from '../../scripts/toActiveCallContent';
import { useCallsStore } from '../../store/calls';
import CallTopBarActions from './call-top-bar-actions.vue';

const props = defineProps<{
	call: Call;
}>();

const emit = defineEmits<{
	transfer: [];
}>();

const { t } = useI18n();
const offersStore = useOffersStore();
const callsStore = useCallsStore();
const callTransferPopupStore = useCallTransferPopupStore();

// Same identity as the dock's pill, masking included. The bar shows the number
// alone (AC_13.01.01): the contact's name is the right panel's (US_13.06).
const preview = computed(() => toActiveCallContent(props.call));

// A hidden number is never put on the clipboard, masked or not: the mask is
// useless there and the real one is what `hideNumber` withholds.
const copyableNumber = computed(() =>
	props.call.hideNumber ? undefined : props.call.displayNumber || undefined,
);

/**
 * @author Oleksandr Palonnyi
 * a call is the offer being looked at before it is accepted (US_13.08) only while
 * the offers store holds it: an unanswered call without an offer, such as an outbound
 * attempt, has no Accept / Decline to act on. Both buttons go through the offers store
 * like the offer card's, so they share one in-flight lock
 * [WS-105](https://webitel.atlassian.net/browse/WS-105)
 */
const isOffered = computed(() => offersStore.hasOffer(props.call.id));

// The bar's other two states follow the call, not the task: a form can land mid-call
// without the call's actions going anywhere, and once hung up there is nothing
// left to mute, hold, transfer or end.
const isConnected = computed(() => isActiveCall(props.call));

const postProcessingTask = computed(() => {
	const { task } = props.call;
	if (isConnected.value || !task) return null;
	return useProcessingStore(task).isPostProcessing ? task : null;
});

/**
 * @author Polina Sukhorukova
 * The Call window's call is the hotkey target for every call hotkey, whichever
 * call is live: the bar takes them all while it is on screen and does what its
 * buttons do. Alt+E declines while the call is still an offer. Once the call has
 * hung up there is nothing to act on, and the press is not passed on to the live
 * call (ADR-0033)
 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
 */
useHotkey(HotkeyAction.End, () => {
	if (isOffered.value) offersStore.decline(props.call.id);
	else if (isConnected.value) callsStore.hangup(props.call.id);
});
useHotkey(HotkeyAction.ToggleMute, () => {
	if (isConnected.value) callsStore.toggleMute(props.call.id);
});
useHotkey(HotkeyAction.ToggleHold, () => {
	if (isConnected.value) callsStore.toggleHold(props.call.id);
});
// toggles, like cc-workspaces: a popup open for any call is closed
useHotkey(HotkeyAction.ToggleTransfer, () => {
	if (callTransferPopupStore.isOpenTransferPopup) {
		callTransferPopupStore.close();
	} else if (canTransferCall(props.call)) {
		callTransferPopupStore.open(props.call.id);
	}
});
</script>

<style scoped>
/* DES-711 sets the caller's number in italic, like the queue beneath it */
.call-top-bar :deep(.task-top-bar__name) {
	font-style: italic;
}
</style>
