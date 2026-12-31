import { AgentsAPI } from '@webitel/api-services/api';
import type { EngineAgentStatusStatisticItem } from '@webitel/api-services/gen/models';
import { endOfDay, startOfDay } from 'date-fns';
import { defineStore } from 'pinia';
import { ref } from 'vue';

import { useAgentStore } from '../../../../../features/agent/store/agent';

/**
 * @author Polina Sukhorukova
 * the agent's own figures for the current day, one response shared by the
 * blocks of the home page. The day is taken anew on every load, so a page left
 * open overnight moves on to the new day
 * [WS-279](https://webitel.atlassian.net/browse/WS-279) Каркас домашньої сторінки та час у статусах
 */
export const useAgentStatisticsStore = defineStore(
	'ui/home/agent-statistics',
	() => {
		const agentStore = useAgentStore();

		const statistics = ref<EngineAgentStatusStatisticItem | null>(null);

		async function loadStatistics() {
			if (!agentStore.agentId) return;

			const now = new Date();
			try {
				statistics.value = await AgentsAPI.getStatusStatisticsItem({
					agentId: agentStore.agentId,
					from: String(startOfDay(now).getTime()),
					to: String(endOfDay(now).getTime()),
				});
			} catch (err) {
				// the api has already notified the agent; the last figures stay
				console.warn('[home] agent statistics not loaded', err);
			}
		}

		return {
			statistics,

			loadStatistics,
		};
	},
);
