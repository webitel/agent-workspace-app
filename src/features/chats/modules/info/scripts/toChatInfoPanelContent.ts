import type { Task } from 'webitel-sdk';

import { ChannelType, toChatChannelType } from '../../../scripts/chatChannel';
import { findClientContact } from '../../../scripts/findClientContact';
import type { IThread } from '../../../types/ChatSession.types';
import type { ChatInfoPanelContent } from '../types/ChatInfoPanelContent.types';

// A queue's name after a transfer, which names no queue; cc-workspaces hid it.
const TRANSFER_QUEUE_NAME = 'transfer';

// Types whose username is not for people to read: Facebook's is the page-scoped
// id (PSID), WhatsApp's the phone number without its plus (wa_id).
const UNREADABLE_USERNAME_TYPES: ReadonlySet<ChannelType> = new Set([
	ChannelType.ThreadChannelTypeFacebook,
	ChannelType.ThreadChannelTypeWhatsapp,
]);

/**
 * Maps a chat's task and its thread onto what the right panel's info block
 * shows. The channel and the client come from the thread the chat session reads
 * over REST: the preview the task carries has neither (no channel, and members
 * without their contacts). Until the session has read the thread, those lines
 * are absent. The queue and the times are the task's.
 *
 * Whether the client's username is readable is told by the client's own
 * channel type, which the contact carries whether or not the thread names its
 * channel.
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
	const clientChannelType = toChatChannelType(client?.type);
	const username =
		clientChannelType && UNREADABLE_USERNAME_TYPES.has(clientChannelType)
			? undefined
			: client?.username;
	const queueName = task.queue?.name;

	return {
		channelType: toChatChannelType(channel?.type),
		channel: channel?.address || channel?.name || undefined,
		from: client?.phone || username || undefined,
		queueName:
			queueName && queueName !== TRANSFER_QUEUE_NAME ? queueName : undefined,
		acceptedAt: task.bridgedAt || undefined,
	};
}
