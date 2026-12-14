import type {
	ReportingDraft,
	ReportingRequest,
} from '../types/Reporting.types';
import { toNaiveUtcTimestamp } from './naiveUtcTimestamp';

/**
 * @author Oleksandr Palonnyi
 * The next distribution is only scheduled for a failure on a member's call:
 * that is all the form shows it for. cc-workspaces sent the time whenever its switch
 * was on, even for a success or a call with no member behind it.
 * [WS-205](https://webitel.atlassian.net/browse/WS-205) [FE][NWS] Не відображається вкладка Post-processing, якщо в черзі увімкнено постобробку без схеми постобробки
 */
export function toReportingRequest(
	draft: ReportingDraft,
	{
		canScheduleNextDistribution,
	}: {
		canScheduleNextDistribution: boolean;
	},
): ReportingRequest {
	const request: ReportingRequest = {
		success: draft.isSuccessful,
		description: draft.description,
	};
	const isNextDistributionScheduled =
		canScheduleNextDistribution &&
		!draft.isSuccessful &&
		draft.isNextDistributionScheduled;
	if (isNextDistributionScheduled) {
		request.nextDistributeAt = toNaiveUtcTimestamp(
			draft.nextDistributeAt,
		) as number;
	}
	return request;
}
