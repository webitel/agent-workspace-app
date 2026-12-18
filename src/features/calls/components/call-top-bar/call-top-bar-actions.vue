<template>
	<div class="call-top-bar-actions">
		<!-- not in the MVP: the numpad (AC_13.01.03), video (AC_13.01.05) and the
		     video call's chat (AC_13.01.07) get stories of their own. AC_13.01.01
		     marks them "not MVP", so their buttons are commented out rather than
		     shown disabled; restore them when those stories land.
		     [WS-184](https://webitel.atlassian.net/browse/WS-184) [FE][NWS] Верхня панель активного дзвінка: відображаються кнопки, які не входять в MVP (numpad, камера, повідомлення) -->
<!--		<wt-button-->
<!--			:aria-label="t('ui.call.activeCall.actions.numpad')"-->
<!--			:color="ButtonColor.SECONDARY"-->
<!--			icon="numpad"-->
<!--			:size="ComponentSize.SM"-->
<!--			:variant="ButtonVariant.TEXT"-->
<!--			width-by-content-->
<!--			disabled-->
<!--		/>-->
		<wt-button
			:aria-label="t('ui.call.activeCall.actions.mute')"
			:aria-pressed="isMuted"
			:icon="isMuted ? 'mic-muted' : 'mic'"
			:variant="toggleVariant(isMuted)"
			:color="ButtonColor.SECONDARY"
			:size="ComponentSize.SM"
			width-by-content
			@click="callsStore.toggleMute(call.id)"
		/>
<!--		<wt-button-->
<!--			:aria-label="t('ui.call.activeCall.actions.camera')"-->
<!--			:color="ButtonColor.SECONDARY"-->
<!--			icon="video-cam-off"-->
<!--			:size="ComponentSize.SM"-->
<!--			:variant="ButtonVariant.TEXT"-->
<!--			width-by-content-->
<!--			disabled-->
<!--		/>-->
		<wt-button
			:aria-label="t('ui.call.activeCall.actions.hold')"
			:aria-pressed="call.isHold"
			:variant="toggleVariant(call.isHold)"
			:color="ButtonColor.SECONDARY"
			icon="hold"
			:size="ComponentSize.SM"
			width-by-content
			@click="callsStore.toggleHold(call.id)"
		/>
<!--		<wt-button-->
<!--			:aria-label="t('ui.reusable.message')"-->
<!--			:color="ButtonColor.SECONDARY"-->
<!--			icon="chat"-->
<!--			:size="ComponentSize.SM"-->
<!--			:variant="ButtonVariant.TEXT"-->
<!--			width-by-content-->
<!--			disabled-->
<!--		/>-->

		<wt-divider
			class="call-top-bar-actions__divider"
			variant="vertical"
		/>

		<!-- TECH-DEBT(TD-12): no bridge icon here; a bridge starts from the dock only -->
		<wt-button
			:aria-label="t('ui.call.activeCall.actions.transfer')"
			:color="ButtonColor.TRANSFER"
			icon="call-transfer--filled"
			:size="ComponentSize.SM"
			:disabled="!canTransfer"
			@click="emit('transfer')"
		/>
		<wt-button
			:aria-label="t('ui.call.activeCall.actions.hangup')"
			:color="ButtonColor.ERROR"
			icon="call-end--filled"
			:size="ComponentSize.SM"
			@click="callsStore.hangup(call.id)"
		/>
	</div>
</template>

<script setup lang="ts">
import {
	ButtonColor,
	ButtonVariant,
	ComponentSize,
} from '@webitel/ui-sdk/enums';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Call } from 'webitel-sdk';
import { canTransferCall } from '../../scripts/canTransferCall';
import { useCallsStore } from '../../store/calls';

const props = defineProps<{
	call: Call;
}>();

const emit = defineEmits<{
	transfer: [];
}>();

const { t } = useI18n();
const callsStore = useCallsStore();

const isMuted = computed(() => Boolean(props.call.muted));
const canTransfer = computed(() => canTransferCall(props.call));

// wt-button has no pressed state of its own; the dock's actions mark one by
// filling the button, and the bar follows suit
const toggleVariant = (isPressed: boolean) =>
	isPressed ? ButtonVariant.ACTIVE : ButtonVariant.TEXT;
</script>

<style scoped>
.call-top-bar-actions {
	display: flex;
	align-items: center;
	gap: var(--spacing-xs);
}

/* a vertical divider is as tall as its container, which sets no height of its
   own; stretched, it spans the buttons as in DES-711 */
.call-top-bar-actions__divider {
	align-self: stretch;
	min-height: auto;
	padding: 0;
}
</style>
