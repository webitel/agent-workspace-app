import type { ChatChannel, RawThreadPreview, Task } from 'webitel-sdk';

import i18n from '../../../app/locale/i18n';
import {
	type OfferCardContent,
	OfferKind,
} from '../../../ui/notifications/modules/offers/types/Offer.types';
import { toOfferVariables } from '../../variables/scripts/toOfferVariables';

// KNOWN-ISSUE(KI-9): webitel-sdk's `RawThreadPreview` does not type `channel`,
// so the mapper declares its own type
/**
 * The call-center adds the gateway to the thread it pushes with a chat task,
 * but the SDK's `RawThreadPreview` does not declare `channel` yet. Drop this
 * once the SDK does.
 */
type ThreadPreviewWithChannel = RawThreadPreview & {
	channel?: ChatChannel;
};

/**
 * Maps an SDK chat `Task` onto the channel-neutral offer card content contract, so the
 * notifications module stays free of `webitel-sdk`.
 */

/**
 * The thread subject is the chat's title — the client's name as the chat
 * backend knows it — so it wins over `distribute.member_name`, which for chats
 * often repeats the username (`communication.destination`). Neither present is
 * the "contact not identified" case (AC_06.01.01). Full contact identification
 * is E7's job, not this story's.
 */
function resolveName(task: Task): string | undefined {
	// KNOWN-ISSUE(KI-8, WS-35): chats have no contact identification, so the
	// card often has no name
	return task.thread?.subject || task.displayName || undefined;
}

/**
 * The client's username, from `communication.destination`. Dropped when it
 * only repeats the name, as the SDK does for a call's number.
 */
function resolveIdentifier(task: Task): string | undefined {
	const identifier = task.displayNumber || undefined;
	return identifier === resolveName(task) ? undefined : identifier;
}

function resolveSource(task: Task): OfferCardContent['source'] {
	// KNOWN-ISSUE(KI-9): casts to the local type until webitel-sdk types
	// `channel`
	const thread = task.communication.thread as
		| ThreadPreviewWithChannel
		| undefined;
	// KNOWN-ISSUE(KI-4, WS-35): `thread.channel.name` has not been seen on a
	// live instance; without it the Channel line stays hidden
	const channel = thread?.channel;

	return channel?.name
		? {
				label: i18n.global.t('ui.notifications.offer.channel'),
				value: channel.name,
			}
		: undefined;
}

export function toChatOfferContent(task: Task): OfferCardContent {
	return {
		kind: OfferKind.Chat,
		name: resolveName(task),
		identifier: resolveIdentifier(task),
		source: resolveSource(task),
		queueName: task.queue?.name || undefined,
		/**
		 * The schema's variables; the SDK has already dropped the call-center's
		 * own `cc_*` keys.
		 */
		// KNOWN-ISSUE(KI-7, WS-66): every one is shown until US_06.02 lets Flow
		// pick which reach the card
		variables: toOfferVariables(task.variables),
		body: task.thread?.lastMsg,
		offeredAt: task.offeringAt || undefined,
		// KNOWN-ISSUE(KI-5, WS-32): assumes `team_accept_timeout` is the queue's
		// Chat accept timeout; not checked against the admin settings
		acceptTimeoutSec: task.acceptTimeoutSec || undefined,
	};
}
