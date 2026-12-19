import type { AccountModel, ThreadPreview } from '@webitel/chat-web-sdk';
import { findClientContact } from '../../../../../scripts/findClientContact';
import { isSelfContact } from '../../../../../scripts/isSelfContact';
import { toChatChannelType } from '../../../../../scripts/toChatChannelType';
import { toReadableUsername } from '../../../../../scripts/toReadableUsername';
import type { ChatPreview } from '../types/ChatPreview.types';
import { toLastMessage } from './toLastMessage';

/**
 * Maps a listed chat's thread preview, as chat-web-sdk keeps it, onto what its
 * row in the chat list shows. The preview is the row's one source (ADR-0038):
 * the client, the chat channel and the queue come with the thread the server
 * returned, the last message and the unread count from the socket since. The
 * task only puts the chat on the list; its `thread` is a snapshot from
 * distribution and is not read here.
 *
 * The client is named by their messenger username when it is for people to
 * read, else by their name (AC_02.03.01).
 *
 * Who wrote the message is "the agent" or "not the agent": a thread can hold
 * bots and other operators, and the row distinguishes only the agent's own
 * messages. The message names its sender, so this does not depend on the
 * thread's member list, which at distribution time may not yet include the
 * agent. It stays unknown until the agent's account loads, so a row never calls
 * the agent's message the client's.
 */
export function toChatPreview(
	threadPreview: ThreadPreview | undefined,
	account: AccountModel | null,
): ChatPreview {
	const client = findClientContact(threadPreview?.members);
	const channel = threadPreview?.channel;
	const lastMessage =
		threadPreview?.lastMessage && toLastMessage(threadPreview.lastMessage);

	const body = lastMessage?.body;
	const at = lastMessage?.at;

	const sender =
		account?.contact?.sub && lastMessage?.senderContact
			? isSelfContact(lastMessage.senderContact, account)
				? 'agent'
				: 'client'
			: undefined;

	return {
		name: toReadableUsername(client) || client?.name || undefined,
		channel: channel?.name
			? {
					name: channel.name,
					type: toChatChannelType(channel.type),
				}
			: undefined,
		queueName: threadPreview?.queue?.name || undefined,
		lastMessage:
			body || at !== undefined
				? {
						body,
						at,
						sender,
					}
				: undefined,
	};
}
