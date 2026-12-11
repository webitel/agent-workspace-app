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
import { AgentStatus, ChipColor } from '@webitel/ui-sdk/enums';
import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { useAgentStore } from '../../../features/agent/store/agent';

const { t } = useI18n();

const {
	status: agentStatus,
	onlineSkill,
	statusPayload: pauseCause,
} = storeToRefs(useAgentStore());

/**
 * @author Polina Sukhorukova
 * the status type is what the agent status is about: the activity type when
 * Online, the pause cause on Pause, a fixed "Break out" on break out. Offline
 * has no status type, and an Online without an activity type or a Pause
 * without a cause shows none either, so there is no chip at all
 * [WS-112](https://webitel.atlassian.net/browse/WS-112) [NWS][FE] Оновлення вигляду Хедеру
 */
const chip = computed(() => {
	if (agentStatus.value === AgentStatus.ONLINE && onlineSkill.value?.name)
		return {
			text: onlineSkill.value.name,
			color: ChipColor.SUCCESS,
		};

	if (agentStatus.value === AgentStatus.PAUSE && pauseCause.value)
		return {
			text: pauseCause.value,
			color: ChipColor.WARNING,
		};

	if (agentStatus.value === AgentStatus.BREAK_OUT)
		return {
			text: t('objects.agent.status.breakOut'),
			color: ChipColor.ERROR,
		};

	return null;
});
</script>
