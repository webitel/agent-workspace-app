import type { Call } from 'webitel-sdk';

import { OutboundCallStatus } from '../enums/OutboundCallStatus.enum';

export function getOutboundCallStatus(
	call: Call | null | undefined,
): OutboundCallStatus {
	if (!call) return OutboundCallStatus.Dialing;
	// KNOWN-ISSUE(KI-73, WS-155): without a web phone this is the agent's own answer
	if (call.answeredAt > 0) return OutboundCallStatus.Answered;
	if (call.hangupAt > 0) return OutboundCallStatus.NoAnswer;
	return OutboundCallStatus.Ringing;
}
