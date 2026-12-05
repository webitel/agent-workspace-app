import type { Task } from 'webitel-sdk';

import {
	type OfferCardContent,
	OfferKind,
} from '../../../ui/notifications/modules/offers/types/Offer.types';

/**
 * Maps an SDK chat `Task` onto the channel-neutral offer card content contract, so the
 * notifications module stays free of `webitel-sdk`.
 */

/**
 * `distribute.member_name` — the name pushed from the schema or member. Null
 * when the platform has nothing, which is the "contact not identified" case
 * (AC_06.01.01). Full contact identification is E7's job, not this story's.
 */
function resolveName(task: Task): string | undefined {
	return task.displayName || undefined;
}

export function toChatOfferContent(task: Task): OfferCardContent {
	return {
		kind: OfferKind.Chat,
		name: resolveName(task),
		// the client's username, from `communication.destination`
		identifier: task.displayNumber || undefined,
		/**
		 * AC_06.01.01 wants the gateway the chat arrived through. Nothing on
		 * `Task` carries one — `channel` is the channel *type* (`im`) and
		 * `Task.queue` is only `{ id, name }` — so the line is omitted rather
		 * than filled with the communication type, which would read as a gateway
		 * name and mislead on any tenant running more than one. Asked for on
		 * WS-35.
		 */
		source: undefined,
		body: task.thread?.lastMsg,
		/**
		 * The chat card's time to accept belongs to the chat story (AC_06.01.05,
		 * WS-35), not to WS-32; until it is taken there the block stays hidden.
		 */
		offeredAt: undefined,
		acceptTimeoutSec: undefined,
	};
}
