import { type Call, CallDirection } from 'webitel-sdk';
import type {
	OutboundCallAssignment,
	OutboundCallAttempt,
} from '../types/OutboundCallAttempt.types';
import { isCallMatchingDialedCallIds } from './isCallMatchingDialedCallIds';

/**
 * @author Oleksandr Palonnyi
 * The ids the dial returned name the attempt's call. Until they come, the call is the one
 * placed from this tab's socket: only one dial request is open at a time. The one exception
 * is a late call of a dial whose request was rejected. A Consult call can carry the same
 * socket id, hence the parent check. Full reasoning: ADR-0026
 * [WTEL-WS-13](https://webitel.atlassian.net/browse/WTEL-WS-13)
 * [WS-155](https://webitel.atlassian.net/browse/WS-155) [NWS][FE] Відкривати плажку активного дзвінка в розгорнутому стані після прийняття вихідного дзвінка
 */
export function linkAttemptsToCalls({
	attempts,
	callList,
}: {
	attempts: OutboundCallAttempt[];
	callList: Call[];
}): OutboundCallAssignment[] {
	const listedCallIds = new Set(callList.map((call) => call.id));
	const candidateCalls = callList.filter(
		(call) =>
			call.direction === CallDirection.Outbound &&
			!listedCallIds.has(call.parentId),
	);

	function findCallOf({
		dialedCallIds,
		callIdsBeforeDial,
	}: OutboundCallAttempt): Call | undefined {
		return candidateCalls.find((call) => {
			if (callIdsBeforeDial.has(call.id)) return false;
			if (dialedCallIds)
				return isCallMatchingDialedCallIds(call, dialedCallIds);

			// KNOWN-ISSUE(KI-75, WS-155): needs `sock_id` from the backend, not checked live
			return call.isFromThisInstance();
		});
	}

	const assignments: OutboundCallAssignment[] = [];
	for (const attempt of attempts) {
		const { id: attemptId, placedCall, dialedCallIds } = attempt;
		const isPlacedCallFinal =
			placedCall &&
			(!dialedCallIds ||
				isCallMatchingDialedCallIds(placedCall, dialedCallIds));
		if (isPlacedCallFinal) continue;

		const call = findCallOf(attempt) ?? null;
		if (call || placedCall) {
			assignments.push({
				attemptId,
				call,
			});
		}
	}
	return assignments;
}
