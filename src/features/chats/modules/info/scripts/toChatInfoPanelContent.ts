import type { Task } from 'webitel-sdk';

import { ChatChannelType } from '../../../enums/ChatChannelType.enum';
import { findClientContact } from '../../../scripts/findClientContact';
import { toChatChannelType } from '../../../scripts/toChatChannelType';
import type { IThread } from '../../../types/ChatSession.types';
import type { ChatInfoPanelContent } from '../types/ChatInfoPanelContent.types';

// A queue's name after a transfer, which names no queue; cc-workspaces hid it.
const TRANSFER_QUEUE_NAME = 'transfer';

// Types whose username is not for people to read: Facebook's is the page-scoped
// id (PSID), WhatsApp's the phone number without its plus (wa_id).
const UNREADABLE_USERNAME_TYPES: ReadonlySet<ChatChannelType> = new Set([
	ChatChannelType.ThreadChannelTypeFacebook,
	ChatChannelType.ThreadChannelTypeWhatsapp,
]);

/**
 * The client's username, unless it is not for people to read: on Facebook and
 * WhatsApp by type, told by the client's own channel type, which the contact
 * carries whether or not the thread names its channel; and on any channel when
 * it only repeats the client's id (`sub`), as a Telegram account without a
 * @username has it.
 */
function toReadableUsername(client?: {
	username?: string;
	sub?: string;
	type?: string;
}): string | undefined {
	if (!client?.username || client.username === client.sub) return undefined;
	const type = toChatChannelType(client.type);
	return type && UNREADABLE_USERNAME_TYPES.has(type)
		? undefined
		: client.username;
}

/**
 * Maps a chat's task and its thread onto what the right panel's info block
 * shows. The channel and the client come from the thread the chat session reads
 * over REST: the preview the task carries has neither (no channel, and members
 * without their contacts). Until the session has read the thread, those lines
 * are absent. The queue and the times are the task's.
 *
 * From is the client's phone, else their username if it is one a person can
 * read, else the name their messenger profile shows, as cc-workspaces showed a
 * chat's client by name.
 */
export function toChatInfoPanelContent({
	task,
	thread,
}: {
	task: Task;
	thread?: IThread | null;
}): ChatInfoPanelContent {
	const channel = thread?.channel;
	const client = findClientContact(thread?.members);
	const queueName = task.queue?.name;

	return {
		channelType: toChatChannelType(channel?.type),
		channel: channel?.address || channel?.name || undefined,
		from:
			client?.phone || toReadableUsername(client) || client?.name || undefined,
		queueName:
			queueName && queueName !== TRANSFER_QUEUE_NAME ? queueName : undefined,
		acceptedAt: task.bridgedAt || undefined,
	};
}
