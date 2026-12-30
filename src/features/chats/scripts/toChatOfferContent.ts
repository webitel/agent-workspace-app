import type { ChatChannel, RawThreadPreview, Task } from 'webitel-sdk';

import i18n from '../../../app/locale/i18n';
import {
	type OfferCardContent,
	OfferKind,
} from '../../../ui/notifications/modules/offers/types/Offer.types';
import { toOfferVariables } from '../../variables/scripts/toOfferVariables';
import { toChatChannelIcon } from './toChatChannelIcon';
import { toChatChannelType } from './toChatChannelType';

// KNOWN-ISSUE(KI-9): webitel-sdk does not type `channel`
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
 * often repeats `communication.destination`. Neither present is the "contact
 * not identified" case (AC_06.01.01). Full contact identification is E7's job,
 * not this story's.
 */
function resolveName(task: Task): string | undefined {
	// KNOWN-ISSUE(KI-8, WS-35): chats have no contact identification
	// KNOWN-ISSUE(KI-76, WS-19): `displayName` can be the client's messenger id
	return task.thread?.subject || task.displayName || undefined;
}

/**
 * The line under the name, from `communication.destination`. Dropped when it
 * only repeats the name; for a call the SDK drops the name instead.
 */
function resolveIdentifier(task: Task): string | undefined {
	// KNOWN-ISSUE(KI-76, WS-19): can be the client's messenger id, not a username
	const identifier = task.displayNumber || undefined;
	return identifier === resolveName(task) ? undefined : identifier;
}

/**
 * The gateway the chat came through: its name, and its logo picked by the
 * channel's type, which the call-center sends in short form (`telegram_bot`).
 */
function resolveSource(task: Task): OfferCardContent['source'] {
	const thread = task.communication.thread as
		| ThreadPreviewWithChannel
		| undefined;
	const channel = thread?.channel;
	if (!channel?.name) return undefined;

	return {
		label: i18n.global.t('ui.notifications.offer.channel'),
		value: channel.name,
		icon: toChatChannelIcon(toChatChannelType(channel.type)),
	};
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
		 * own `cc_*` keys. Every one is shown until US_06.02 (WS-66) lets Flow
		 * pick which reach the card.
		 */
		// KNOWN-ISSUE(KI-7, WS-66): every variable reaches the card
		variables: toOfferVariables(task.variables),
		body: task.thread?.lastMsg,
		offeredAt: task.offeringAt || undefined,
		// KNOWN-ISSUE(KI-5, WS-32): the accept timeout per channel is unverified
		acceptTimeoutSec: task.acceptTimeoutSec || undefined,
	};
}
