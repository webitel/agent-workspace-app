import { type Call, CallDirection } from 'webitel-sdk';
import type { DialedCallIds } from '../types/DialedCallIds.types';
import type {
	OutboundCallAssignment,
	OutboundCallAttempt,
} from '../types/OutboundCallAttempt.types';
import { isCallNamedByDialedIds } from './isCallNamedByDialedIds';
import { isPlacedCallNamedByDial } from './isPlacedCallNamedByDial';

function hasDialedCallIds(dialedCallIds: DialedCallIds): boolean {
	return Boolean(dialedCallIds.callId || dialedCallIds.sipId);
}

/**
 * @author Oleksandr Palonnyi
 * Attempts with ids are linked first, so an attempt without ids cannot take a call
 * another attempt's ids name. Full reasoning: ADR-0026
 * [WTEL-WS-13](https://webitel.atlassian.net/browse/WTEL-WS-13)
 * [WS-155](https://webitel.atlassian.net/browse/WS-155) [NWS][FE] Відкривати плажку активного дзвінка в розгорнутому стані після прийняття вихідного дзвінка
 */
export function linkAttemptsToCalls({
	attempts,
	callList,
	callIdsClaimedByDial,
	callIdsClaimedByElimination,
}: {
	attempts: OutboundCallAttempt[];
	callList: Call[];
	callIdsClaimedByDial: ReadonlySet<string>;
	callIdsClaimedByElimination: ReadonlySet<string>;
}): OutboundCallAssignment[] {
	const outboundCalls = callList.filter(
		(existingCall) => existingCall.direction === CallDirection.Outbound,
	);
	const placedCallByAttemptId = new Map(
		attempts.map((attempt) => [
			attempt.id,
			attempt.placedCall,
		]),
	);
	const assignments = new Map<string, Call | null>();

	function setPlacedCall(attemptId: string, call: Call | null) {
		placedCallByAttemptId.set(attemptId, call);
		assignments.set(attemptId, call);
	}

	function findAttemptIdHoldingCall(callId: string): string | undefined {
		for (const [attemptId, placedCall] of placedCallByAttemptId) {
			if (placedCall?.id === callId) return attemptId;
		}
		return undefined;
	}

	/**
	 * @author Oleksandr Palonnyi
	 * An attempt with ids takes only the call the ids name, never one listed before the
	 * dial, so a stuck attempt cannot adopt a call dialled elsewhere. A call held only by
	 * elimination does not block the ids, or a late-ids attempt would stay in Dialing for
	 * good; its attempt drops it, so that card cannot hang up a foreign call
	 * [WS-155](https://webitel.atlassian.net/browse/WS-155) [NWS][FE] Відкривати плажку активного дзвінка в розгорнутому стані після прийняття вихідного дзвінка
	 */
	function linkAttemptsByDialedIds() {
		const callIdsTakenByDial = new Set([
			...callIdsClaimedByDial,
			...attempts.flatMap((attempt) =>
				attempt.placedCall && isPlacedCallNamedByDial(attempt)
					? [
							attempt.placedCall.id,
						]
					: [],
			),
		]);

		for (const attempt of attempts) {
			if (!hasDialedCallIds(attempt.dialedCallIds)) continue;
			if (isPlacedCallNamedByDial(attempt)) continue;

			const dialedCall = outboundCalls.find(
				(existingCall) =>
					!attempt.callIdsBeforeDial.has(existingCall.id) &&
					!callIdsTakenByDial.has(existingCall.id) &&
					isCallNamedByDialedIds(existingCall, attempt.dialedCallIds),
			);
			if (!dialedCall) {
				if (placedCallByAttemptId.get(attempt.id)) {
					setPlacedCall(attempt.id, null);
				}
				continue;
			}

			const holdingAttemptId = findAttemptIdHoldingCall(dialedCall.id);
			if (holdingAttemptId) setPlacedCall(holdingAttemptId, null);
			setPlacedCall(attempt.id, dialedCall);
			callIdsTakenByDial.add(dialedCall.id);
		}
	}

	/**
	 * @author Oleksandr Palonnyi
	 * Attempts without ids (request still open, external phone, failed web phone dial) take,
	 * in dialling order, the first new outbound call nobody owns or claimed; two foreign
	 * calls at the same moment may be swapped, an accepted risk
	 * [WTEL-WS-13](https://webitel.atlassian.net/browse/WTEL-WS-13)
	 */
	function linkAttemptsByElimination() {
		for (const attempt of attempts) {
			if (
				placedCallByAttemptId.get(attempt.id) ||
				hasDialedCallIds(attempt.dialedCallIds)
			) {
				continue;
			}

			const newOutboundCall = outboundCalls.find(
				(existingCall) =>
					!attempt.callIdsBeforeDial.has(existingCall.id) &&
					!callIdsClaimedByDial.has(existingCall.id) &&
					!callIdsClaimedByElimination.has(existingCall.id) &&
					!findAttemptIdHoldingCall(existingCall.id),
			);
			if (newOutboundCall) setPlacedCall(attempt.id, newOutboundCall);
		}
	}

	linkAttemptsByDialedIds();
	linkAttemptsByElimination();

	return [
		...assignments,
	].map(([attemptId, call]) => ({
		attemptId,
		call,
	}));
}
