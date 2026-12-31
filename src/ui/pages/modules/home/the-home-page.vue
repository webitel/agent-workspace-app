<template>
	<section class="the-home-page">
		<template v-if="hasCallCenterLicense">
			<wt-layout class="the-home-page__statuses">
				<home-agent-statuses :statistics="statistics" />
			</wt-layout>
			<div class="the-home-page__columns wt-scrollbar">
				<wt-layout :default-width="SIDE_COLUMN_WIDTH" />
				<wt-layout />
				<wt-layout :default-width="SIDE_COLUMN_WIDTH" />
			</div>
		</template>
	</section>
</template>

<script setup lang="ts">
import { WtLayout } from '@webitel/ui-sdk/components';
import { useCachedInterval } from '@webitel/ui-sdk/composables';
import { WebitelLicense } from '@webitel/ui-sdk/modules/Userinfo';
import { storeToRefs } from 'pinia';

import { useUserinfoStore } from '../../../../features/userinfo/stores/userinfoStore';
import HomeAgentStatuses from './components/home-agent-statuses.vue';
import { useAgentStatisticsStore } from './store/agent-statistics';

const SIDE_COLUMN_WIDTH = 320;
const STATISTICS_REFRESH_MS = 5 * 1000;

const agentStatisticsStore = useAgentStatisticsStore();
const { statistics } = storeToRefs(agentStatisticsStore);

/**
 * @author Polina Sukhorukova
 * without the call center license the page is left to the KPI panel alone,
 * so the agent's statistics are not requested either (AC_21.01)
 * [WS-279](https://webitel.atlassian.net/browse/WS-279) Каркас домашньої сторінки та час у статусах
 */
const hasCallCenterLicense = useUserinfoStore().hasLicense(
	WebitelLicense.CallCenter,
);

// stops with the page and skips the ticks of a hidden browser tab
const { subscribe } = useCachedInterval({
	timeout: STATISTICS_REFRESH_MS,
});

if (hasCallCenterLicense) subscribe(agentStatisticsStore.loadStatistics);
</script>

<style scoped>
.the-home-page {
	display: flex;
	flex-direction: column;
	gap: var(--wt-page-default-body-gap);
	min-width: 0;
	min-height: 0;
}

.the-home-page__statuses {
	--wt-layout-default-padding: var(--spacing-xs);

	flex: 0 0 auto;
	border-bottom: var(--wt-layout-border-width) solid var(--wt-layout-border-color);
}

.the-home-page__columns {
	display: flex;
	flex: 1;
	gap: var(--wt-page-default-body-gap);
	min-height: 0;
	overflow-x: auto;
}
</style>
