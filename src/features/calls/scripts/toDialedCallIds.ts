import type { OutboundCallResult } from 'webitel-sdk';

import type { DialedCallIds } from '../types/DialedCallIds.types';

/**
 * @author Oleksandr Palonnyi
 * `null` is a dial that placed no call: when a web phone dial fails, the SDK emits `error`
 * and resolves that dial with `undefined`. An external phone, which this app does not set,
 * also resolves with `undefined`, but without an `error`
 * [WS-155](https://webitel.atlassian.net/browse/WS-155) [NWS][FE] Відкривати плажку активного дзвінка в розгорнутому стані після прийняття вихідного дзвінка
 */
export function toDialedCallIds(
	dialResult: OutboundCallResult | undefined,
): DialedCallIds | null {
	if (dialResult?.callId) {
		return {
			callId: dialResult.callId,
		};
	}
	if (dialResult?.sipId) {
		return {
			sipId: dialResult.sipId,
		};
	}
	return null;
}
