import type { AccountModel } from '@webitel/chat-web-sdk';
import { isSelfContact } from '../../../../../scripts/isSelfContact';
import type { ChatHeader } from '../../../../../scripts/toChatHeader';
import type { ChatPreview, LastMessage } from '../types/ChatPreview.types';

/**
 * Maps a thread's client and queue, and the last message held for it, onto what
 * its item in the chat list shows.
 *
 * All of it is the thread as the server returned it, kept current by the chats
 * socket. The task is not read here: its own `thread` is a snapshot, taken when
 * the chat was distributed and never refreshed (ADR-0043).
 *
 * Who wrote the message is "the agent" or "not the agent": a thread can hold
 * bots and other operators, and the item distinguishes only the agent's own
 * messages. The message names its sender, so this does not depend on the
 * thread's member list, which at distribution time may not yet include the
 * agent. It stays unknown until the agent's account loads, so an item never calls
 * the agent's message the client's.
 */
export function toChatPreview(
	{ name, queueName }: ChatHeader,
	lastMessage: LastMessage | undefined,
	account: AccountModel | null,
): ChatPreview {
	const body = lastMessage?.body;
	const at = lastMessage?.at;

	const sender =
		account?.contact?.sub && lastMessage?.senderContact
			? isSelfContact(lastMessage.senderContact, account)
				? 'agent'
				: 'client'
			: undefined;

	return {
		name,
		queueName,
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
