import type { OutboundCallAttempt } from '../types/OutboundCallAttempt.types';
import { isCallNamedByDialedIds } from './isCallNamedByDialedIds';

/**
 * @author Oleksandr Palonnyi
 * Only a call the dial named is known to be this tab's. One linked by elimination (an
 * external phone, a failed web phone dial) may be a call dialled on a desk phone or in
 * another tab, so the ids can still take it away
 * [WS-155](https://webitel.atlassian.net/browse/WS-155) [NWS][FE] Відкривати плажку активного дзвінка в розгорнутому стані після прийняття вихідного дзвінка
 */
export function isPlacedCallNamedByDial(
	attempt: Pick<OutboundCallAttempt, 'placedCall' | 'dialedCallIds'>,
): boolean {
	return Boolean(
		attempt.placedCall &&
			isCallNamedByDialedIds(attempt.placedCall, attempt.dialedCallIds),
	);
}
