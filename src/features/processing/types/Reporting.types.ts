export interface ReportingFormValues {
	isSuccessful: boolean;
	description: string;
	isNextDistributionScheduled: boolean;
	nextDistributeAt: number;
}

/**
 * @author Oleksandr Palonnyi
 * The body of `cc_reporting` as cc-workspaces sends it: the backend reads
 * `nextDistributeAt`. webitel-sdk's `Reporting` type names the time
 * `next_distribute_at`, so this is the request's own contract, not the SDK's.
 * `nextDistributeAt` is naive UTC (see `toNaiveUtcTimestamp`).
 * [WS-205](https://webitel.atlassian.net/browse/WS-205) [FE][NWS] Не відображається вкладка Post-processing, якщо в черзі увімкнено постобробку без схеми постобробки
 */
// KNOWN-ISSUE(KI-13, WS-205): a type of its own until webitel-sdk's `Reporting`
// names `nextDistributeAt`
export interface ReportingRequest {
	success: boolean;
	description: string;
	nextDistributeAt?: number;
}
