import type { Call } from 'webitel-sdk';

import type { OutboundCallPreview } from '../../../ui/call/types/OutboundCallPreview.types';
import type { OutboundCallStatus } from '../enums/OutboundCallStatus.enum';
import type { DialedCallIds } from './DialedCallIds.types';

/**
 * One manual dial, from the request until the callee answers or the agent
 * closes it. `placedCall` stays `null` until the platform reports the call.
 */
export interface OutboundCallAttempt {
	id: string;
	destination: string;
	placedCall: Call | null;
	callIdsBeforeDial: ReadonlySet<string>;
	/**
	 * @author Oleksandr Palonnyi
	 * `null` until `callsStore.call` resolves
	 * [WS-155](https://webitel.atlassian.net/browse/WS-155) [NWS][FE] Відкривати плажку активного дзвінка в розгорнутому стані після прийняття вихідного дзвінка
	 */
	dialedCallIds: DialedCallIds | null;
	isHangupRequested: boolean;
}

export interface OutboundCallAttemptView {
	id: string;
	destination: string;
	placedCall: Call | null;
	status: OutboundCallStatus;
	preview: OutboundCallPreview;
	isMuted: boolean;
}

/**
 * @author Oleksandr Palonnyi
 * `call: null` takes a call away from the attempt: its ids name another call, which has
 * not rung yet. The attempt is back to Dialing
 * [WS-155](https://webitel.atlassian.net/browse/WS-155) [NWS][FE] Відкривати плажку активного дзвінка в розгорнутому стані після прийняття вихідного дзвінка
 */
export interface OutboundCallAssignment {
	attemptId: string;
	call: Call | null;
}
