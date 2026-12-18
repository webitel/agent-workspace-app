import type { Task } from 'webitel-sdk';

import { findClientContact } from '../../../scripts/findClientContact';
import { toChatChannelType } from '../../../scripts/toChatChannelType';
import { toReadableUsername } from '../../../scripts/toReadableUsername';
import type { IThread } from '../../../types/ChatSession.types';
import type { ChatInfoPanelContent } from '../types/ChatInfoPanelContent.types';

// A queue's name after a transfer, which names no queue; cc-workspaces hid it.
const TRANSFER_QUEUE_NAME = 'transfer';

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
	// KNOWN-ISSUE(KI-34): the task's thread preview has no channel and no client
	// contact, so Channel and From are absent until the session reads the thread
	const channel = thread?.channel;
	const client = findClientContact(thread?.members);
	const queueName = task.queue?.name;

	return {
		channelType: toChatChannelType(channel?.type),
		// KNOWN-ISSUE(KI-33): a Facebook gateway whose stored address is still its
		// page id shows the page id here until the gateway is saved again
		channel: channel?.address || channel?.name || undefined,
		// KNOWN-ISSUE(KI-32): phone, username, name is the team's order, not the
		// spec's (username, then phone); the BA has not confirmed it
		from:
			client?.phone || toReadableUsername(client) || client?.name || undefined,
		queueName:
			queueName && queueName !== TRANSFER_QUEUE_NAME ? queueName : undefined,
		acceptedAt: task.bridgedAt || undefined,
	};
}
