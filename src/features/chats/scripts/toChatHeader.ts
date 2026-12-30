import type { ContactModel } from '@webitel/chat-web-sdk';
import { toReadableUsername } from './toReadableUsername';

export interface ChatHeader {
	/** the client's messenger username (AC_03.01.01), else their name, else their phone */
	name?: string;
	queueName?: string;
}

/**
 * What a chat's top bar, and its row in the chat list, call the chat: the
 * client's username in the messenger, if a person can read it; else the name
 * their messenger profile shows, as when a Telegram account has no @username;
 * else their phone (CONTEXT.md: Client name).
 */
export function toChatHeader({
	client,
	queueName,
}: {
	client?: ContactModel;
	queueName?: string;
}): ChatHeader {
	return {
		name:
			toReadableUsername(client) || client?.name || client?.phone || undefined,
		queueName: queueName || undefined,
	};
}
