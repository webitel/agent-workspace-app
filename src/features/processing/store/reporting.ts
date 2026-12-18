import { eventBus } from '@webitel/ui-sdk/scripts';
import { computed, ref } from 'vue';
import type { Reporting, Task } from 'webitel-sdk';

import { defineKeyedStore } from '../../../app/scripts/defineKeyedStore';
import { toReportingRequest } from '../utils/toReportingRequest';

type AttemptId = Task['id'];

export const NEXT_DISTRIBUTION_DEFAULT_DELAY_MS = 60 * 60 * 1000;

/**
 * @author Oleksandr Palonnyi
 * Reporting has no form on the SDK task to keep its values, unlike a
 * processing form (ADR-0004), so this store keeps them for one attempt. It
 * lives as long as the task, so leaving the Call window keeps what the agent
 * filled in (ADR-0039).
 * [WS-205](https://webitel.atlassian.net/browse/WS-205) [FE][NWS] Не відображається вкладка Post-processing, якщо в черзі увімкнено постобробку без схеми постобробки
 */
const reportingStores = defineKeyedStore(
	'reporting',
	(_id: AttemptId, task: Task) => {
		// TECH-DEBT(TD-6): the values last only as long as the task in memory; no
		// `reportingDraft()` is sent
		const isSuccessful = ref(true);
		const description = ref('');
		const isNextDistributionScheduled = ref(true);
		// TECH-DEBT(TD-7): taken when the store is created, so sent much later it
		// can already be past
		const nextDistributeAt = ref(
			Date.now() + NEXT_DISTRIBUTION_DEFAULT_DELAY_MS,
		);
		const isSending = ref(false);
		const isSent = computed(() => task.reportedAt > 0);

		const canScheduleNextDistribution = computed(() => task.isMember);

		async function send() {
			if (isSending.value) return;
			isSending.value = true;
			const request = toReportingRequest(
				{
					isSuccessful: isSuccessful.value,
					description: description.value,
					isNextDistributionScheduled: isNextDistributionScheduled.value,
					nextDistributeAt: nextDistributeAt.value,
				},
				{
					canScheduleNextDistribution: canScheduleNextDistribution.value,
				},
			);
			try {
				/**
				 * @author Oleksandr Palonnyi
				 * The SDK spreads the object into `cc_reporting` as it is; its
				 * `Reporting` type does not name `nextDistributeAt`, which the
				 * backend reads (see `ReportingRequest`).
				 * [WS-205](https://webitel.atlassian.net/browse/WS-205) [FE][NWS] Не відображається вкладка Post-processing, якщо в черзі увімкнено постобробку без схеми постобробки
				 */
				// KNOWN-ISSUE(KI-12, WS-205): whether `cc_reporting` releases the task at
				// once is not confirmed
				// KNOWN-ISSUE(KI-13, WS-205): the SDK's `Reporting` names the field
				// `next_distribute_at`, hence the cast
				await task.reporting(request as Reporting);
			} catch (err) {
				eventBus.$emit('notification', {
					type: 'error',
					text: err instanceof Error ? err.message : String(err),
				});
			} finally {
				isSending.value = false;
			}
		}

		return {
			isSuccessful,
			description,
			isNextDistributionScheduled,
			nextDistributeAt,
			isSending,
			isSent,
			canScheduleNextDistribution,

			send,
		};
	},
);

export function useReportingStore(task: Task) {
	return reportingStores.use(task.id, task);
}

export function disposeReporting(attemptId: AttemptId) {
	reportingStores.dispose(attemptId);
}
