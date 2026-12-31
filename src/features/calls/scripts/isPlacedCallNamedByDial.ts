import type { OutboundCallAttempt } from '../types/OutboundCallAttempt.types';
import { isCallMatchingDialedCallIds } from './isCallMatchingDialedCallIds';

/**
 * @author Oleksandr Palonnyi
 * `false` while the dial request is open, also for a call placed from this tab's socket: a
 * socket id names the tab, not the dial, and without a web phone such a call goes active
 * when the agent's own device answers, not the callee (ADR-0026)
 * [WS-155](https://webitel.atlassian.net/browse/WS-155) [NWS][FE] Відкривати плажку активного дзвінка в розгорнутому стані після прийняття вихідного дзвінка
 */
export function isPlacedCallNamedByDial(
	attempt: Pick<OutboundCallAttempt, 'placedCall' | 'dialedCallIds'>,
): boolean {
	return Boolean(
		attempt.placedCall &&
			attempt.dialedCallIds &&
			isCallMatchingDialedCallIds(attempt.placedCall, attempt.dialedCallIds),
	);
}
