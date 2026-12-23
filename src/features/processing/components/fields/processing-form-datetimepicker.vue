<template>
	<wt-datepicker
		v-bind="$attrs"
		:model-value="date"
		:timezone="timezone"
		show-time
		@update:model-value="emit('update:modelValue', $event)"
	/>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { getUserTimezone } from '../../utils/getUserTimezone';

// KNOWN-ISSUE(KI-70, WS-243): PrimeVue 4.5.5 drops a typed time, pinned to 4.5.4

// Mirror the underlying wt-datepicker model type (epoch ms | null; type-only import).
type ModelValue = InstanceType<
	typeof import('@webitel/ui-sdk/components').WtDatepicker
>['$props']['modelValue'];

/**
 * @author Oleksandr Palonnyi
 * Typed as what the field takes, not as `ModelValue`: ui-sdk types the
 * datepicker's model as `(Date | Date[]) & number`, which no value satisfies,
 * so Reporting could not pass its epoch ms through a typed template.
 * [WS-205](https://webitel.atlassian.net/browse/WS-205) [FE][NWS] Не відображається вкладка Post-processing, якщо в черзі увімкнено постобробку без схеми постобробки
 */
const props = defineProps<{
	// backend may also send the string sentinel 'now'
	modelValue?: number | string | null;
}>();

const emit = defineEmits<{
	'update:modelValue': [
		value: ModelValue,
	];
}>();

// Coerce to the epoch/null the datepicker expects; 'now' / empty -> now.
const date = computed<number | null>(() => {
	const value = props.modelValue;
	if (!value || value === 'now') return Date.now();
	return typeof value === 'number' ? value : new Date(value).getTime();
});
const timezone = computed(() => getUserTimezone());
</script>
