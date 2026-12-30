<template>
	<processing-wrapper>
		<template #title>
			{{ t('ui.processing.reporting.isSuccess') }}
		</template>

		<template #form>
			<div class="the-reporting__choice">
				<wt-radio
					v-model:selected="reporting.isSuccessful"
					:label="t('vocabulary.yes')"
					:value="true"
				/>
				<wt-radio
					v-model:selected="reporting.isSuccessful"
					:label="t('vocabulary.no')"
					:value="false"
				/>
			</div>

			<template v-if="canChooseNextDistribution">
				<h3 class="the-reporting__question ws-typo-body-1-bold">
					{{ t('ui.processing.reporting.nextDistributeAtTitle') }}
				</h3>
				<div class="the-reporting__choice">
					<wt-radio
						v-model:selected="reporting.isNextDistributionScheduled"
						:label="t('vocabulary.yes')"
						:value="true"
					/>
					<wt-radio
						v-model:selected="reporting.isNextDistributionScheduled"
						:label="t('vocabulary.no')"
						:value="false"
					/>
				</div>
				<processing-form-datetimepicker
					v-if="reporting.isNextDistributionScheduled"
					:model-value="reporting.nextDistributeAt"
					:min-date="earliestNextDistributeAt"
					:label="t('ui.processing.reporting.nextDistributeAt')"
					@update:model-value="onNextDistributeAtChange"
				/>
			</template>

			<wt-textarea
				v-model="reporting.description"
				:label="t('vocabulary.description')"
				:placeholder="t('vocabulary.description')"
			/>
		</template>

		<template #actions>
			<wt-button
				ref="send-button"
				:color="sendButtonColor"
				:disabled="reporting.isSending"
				:loading="reporting.isSending"
				@click="reporting.send()"
			>
				{{ reporting.isSent ? t('reusable.edit') : t('reusable.send') }}
			</wt-button>
		</template>
	</processing-wrapper>
</template>

<script setup lang="ts">
import { WtButton, WtRadio, WtTextarea } from '@webitel/ui-sdk/components';
import { ButtonColor } from '@webitel/ui-sdk/enums';
import { type ComponentPublicInstance, computed, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Task } from 'webitel-sdk';

import { useHotkey } from '../../../ui/hotkeys/composables/useHotkey';
import { HotkeyAction } from '../../../ui/hotkeys/enums/HotkeyAction.enum';
import { useReportingStore } from '../store/reporting';
import ProcessingFormDatetimepicker from './fields/processing-form-datetimepicker.vue';
import ProcessingWrapper from './processing-wrapper.vue';

const props = defineProps<{
	task: Task;
}>();

const { t } = useI18n();

const reporting = computed(() => useReportingStore(props.task));

const canChooseNextDistribution = computed(
	() =>
		reporting.value.canScheduleNextDistribution &&
		!reporting.value.isSuccessful,
);

const sendButtonColor = computed<ButtonColor>(() =>
	reporting.value.isSent ? ButtonColor.SECONDARY : ButtonColor.PRIMARY,
);

/**
 * @author Oleksandr Palonnyi
 * The earliest date is yesterday, as in cc-workspaces, not today: kept as it
 * is there, since the reason for it is not recorded.
 * [WS-205](https://webitel.atlassian.net/browse/WS-205) [FE][NWS] Не відображається вкладка Post-processing, якщо в черзі увімкнено постобробку без схеми постобробки
 */
const earliestNextDistributeAt = computed(() => {
	const yesterday = new Date();
	yesterday.setDate(yesterday.getDate() - 1);
	return yesterday;
});

function onNextDistributeAtChange(value: number | null) {
	if (value === null) return;
	reporting.value.nextDistributeAt = value;
}

const sendButton = useTemplateRef<ComponentPublicInstance>('send-button');

/**
 * @author Polina Sukhorukova
 * Alt+1 puts focus on the only button here, and Enter presses it, as on a
 * processing form: to the agent both are the same Post-processing tab. Why the
 * focus ring is asked for is in `the-processing-form.vue`
 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
 */
useHotkey(HotkeyAction.FocusFormAction1, () => {
	(sendButton.value?.$el as HTMLElement | undefined)?.focus({
		focusVisible: true,
	});
});
</script>

<style scoped>
.the-reporting__choice {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: var(--spacing-xs);
}

.the-reporting__question {
	text-align: center;
}
</style>
