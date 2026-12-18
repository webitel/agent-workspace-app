import type { Call } from 'webitel-sdk';

import {
	type OfferCardContent,
	OfferKind,
} from '../../../ui/notifications/modules/offers/types/Offer.types';
import { toOfferVariables } from '../../variables/scripts/toOfferVariables';

/**
 * Maps an SDK `Call` onto the channel-neutral offer card content contract. Everything the
 * spec calls "наявна логіка" resolves here so the notifications module stays
 * free of `webitel-sdk`.
 */

const MASK = '*****';
const VISIBLE_TAIL = 3;

/**
 * Masked numbers render as `*****678` — a constant-width token, deliberately not
 * length-preserving, so the original number's length isn't leaked.
 */
export function maskNumber(number?: string): string | undefined {
	if (!number) return undefined;
	if (number.length <= VISIBLE_TAIL) return MASK;
	return `${MASK}${number.slice(-VISIBLE_TAIL)}`;
}

/**
 * `Call.displayName` is `''` when the platform has nothing better than the
 * number itself, which is exactly the "contact not identified" case. `hideContact`
 * is a separate backend flag the spec doesn't mention; we fail closed on it.
 */
function resolveName(call: Call): string | undefined {
	if (call.hideContact) return undefined;
	return call.displayName || undefined;
}

export function toCallOfferContent(call: Call): OfferCardContent {
	const number = call.displayNumber;

	return {
		kind: OfferKind.Call,
		name: resolveName(call),
		identifier: call.hideNumber ? maskNumber(number) : number,
		queueName: call.queue?.queue_name || undefined,
		/**
		 * The flow's variables on the call, the same set the call's Info tab
		 * shows (ADR-0009), so the card and the window agree. The SDK types them
		 * as a Map but assigns the event payload, a plain object.
		 */
		// KNOWN-ISSUE(KI-7, WS-66): every payload variable reaches the card; there
		// is no call-side story for picking them
		// TECH-DEBT(TD-4): `cc_*` keys are not filtered; check a live call's payload
		variables: toOfferVariables(
			call.variables as unknown as Record<string, unknown> | undefined,
		),
		/**
		 * The SDK binds the task that distributed the call to it. Its `offeringAt`
		 * is when the call was offered to this agent, the epoch chats count from
		 * too, and `acceptTimeoutSec` is the team's `team_accept_timeout`. A call
		 * with no task (not from a queue) has no accept deadline, so the block hides.
		 */
		offeredAt: call.task?.offeringAt || undefined,
		// KNOWN-ISSUE(KI-5, WS-32): assumed to be the queue's Call accept timeout,
		// not checked against the admin settings
		acceptTimeoutSec: call.task?.acceptTimeoutSec || undefined,
	};
}
