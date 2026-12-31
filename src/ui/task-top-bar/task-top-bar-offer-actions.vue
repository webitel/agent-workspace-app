<template>
	<div class="task-top-bar-offer-actions">
		<wt-button
			:disabled="Boolean(pending)"
			:loading="pending === 'accept'"
			:color="ButtonColor.SUCCESS"
			:size="ComponentSize.SM"
			@click="emit('accept')"
		>
			{{ t('ui.notifications.offer.accept') }}
		</wt-button>
		<wt-button
			:disabled="Boolean(pending)"
			:loading="pending === 'decline'"
			:color="ButtonColor.ERROR"
			:size="ComponentSize.SM"
			@click="emit('decline')"
		>
			{{ t('ui.notifications.offer.decline') }}
		</wt-button>
	</div>
</template>

<script setup lang="ts">
import { WtButton } from '@webitel/ui-sdk/components';
import { ButtonColor, ComponentSize } from '@webitel/ui-sdk/enums';
import { useI18n } from 'vue-i18n';
import { useHotkey } from '../hotkeys/composables/useHotkey';
import { HotkeyAction } from '../hotkeys/enums/HotkeyAction.enum';
import type { OfferAction } from '../notifications/modules/offers/types/Offer.types';

/**
 * @author Oleksandr Palonnyi
 * Accept / Decline for the offer a task window is showing, a call's or a chat's.
 * `pending` locks both buttons while an action runs, like the offer card's,
 * so the SDK is never asked twice
 * [WS-105](https://webitel.atlassian.net/browse/WS-105)
 */
const props = defineProps<{
	pending?: OfferAction;
}>();

const emit = defineEmits<{
	accept: [];
	decline: [];
}>();

const { t } = useI18n();

/**
 * @author Polina Sukhorukova
 * Alt+A accepts the offer whose window is open, ahead of the Offer cards. Only
 * accepting is taken here: Alt+E is the top bar's, which declines while the
 * window shows an offer and ends the interaction once it is accepted
 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
 */
useHotkey(HotkeyAction.Accept, () => {
	if (!props.pending) emit('accept');
});
</script>

<style scoped>
.task-top-bar-offer-actions {
	display: flex;
	align-items: center;
	gap: var(--spacing-xs);
}
</style>
