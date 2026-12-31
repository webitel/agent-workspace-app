<template>
	<ul class="home-agent-statuses">
		<li
			v-for="{ status, color, text, duration } of statuses"
			:key="status"
			class="home-agent-statuses__item"
		>
			<div class="home-agent-statuses__status ws-typo-body-2-bold">
				<wt-indicator
					:color="color"
					:size="ComponentSize.SM"
				/>
				{{ text }}
			</div>
			<span class="ws-typo-body-2">{{ t('vocabulary.duration') }}:</span>
			<span class="ws-typo-body-2-bold">{{ duration }}</span>
		</li>
	</ul>
</template>

<script setup lang="ts">
import type { EngineAgentStatusStatisticItem } from '@webitel/api-services/gen/models';
import { WtIndicator } from '@webitel/ui-sdk/components';
import { AgentStatus, ComponentSize, IconColor } from '@webitel/ui-sdk/enums';
import { convertDuration } from '@webitel/ui-sdk/scripts';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps<{
	statistics: EngineAgentStatusStatisticItem | null;
}>();

const { t } = useI18n();

const statuses = computed(() => [
	{
		status: AgentStatus.ONLINE,
		color: IconColor.SUCCESS,
		text: t('webitelUI.statusSelect.online'),
		duration: convertDuration(Number(props.statistics?.online)),
	},
	{
		status: AgentStatus.OFFLINE,
		color: IconColor.ERROR,
		text: t('webitelUI.statusSelect.offline'),
		duration: convertDuration(Number(props.statistics?.offline)),
	},
	{
		status: AgentStatus.PAUSE,
		color: IconColor.DISABLED,
		text: t('webitelUI.statusSelect.pause'),
		duration: convertDuration(Number(props.statistics?.pause)),
	},
]);
</script>

<style scoped>
.home-agent-statuses {
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: var(--spacing-xs) var(--spacing-lg);
	color: var(--text-main-color);
}

.home-agent-statuses__item,
.home-agent-statuses__status {
	display: flex;
	align-items: center;
}

.home-agent-statuses__item {
	gap: var(--spacing-xs);
}

.home-agent-statuses__status {
	--wt-indicator-dot-offset: 0;

	gap: var(--spacing-xs);
}
</style>
