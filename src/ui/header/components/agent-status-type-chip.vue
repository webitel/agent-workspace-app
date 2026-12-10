<template>
	<wt-chip
		v-if="chip"
		class="agent-status-type-chip"
		:color="chip.color"
		constrained-by-width
	>
		{{ chip.text }}
	</wt-chip>
</template>

<script setup lang="ts">
import { WtChip } from '@webitel/ui-sdk/components';
import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { useAgentStore } from '../../../features/agent/store/agent';
import { toStatusTypeChip } from '../scripts/toStatusTypeChip';

const { t } = useI18n();

const { status, onlineSkill, statusPayload } = storeToRefs(useAgentStore());

const chip = computed(() =>
	toStatusTypeChip({
		status: status.value,
		onlineSkill: onlineSkill.value,
		pauseCause: statusPayload.value,
		breakOutText: t('objects.agent.status.breakOut'),
	}),
);
</script>
