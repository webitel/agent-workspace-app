import { ThreadTag } from '@webitel/chat-web-sdk';

import { threadsService } from '../../../api/chatSdk';
import { findClientContact } from '../../../scripts/findClientContact';
import { toChatChannelType } from '../../../scripts/toChatChannelType';
import { toLastMessage } from '../scripts/toLastMessage';
import type { ChatListCursor, ChatListPage } from '../types/ChatList.types';

/** Enough rows to fill the panel with room to scroll. */
const PAGE_SIZE = 20;

/**
 * One page of the Active tab: the agent's threads, newest last message first,
 * snoozed ones left to their own tab. Each thread brings what the task lacks:
 * its unread count, chat channel, client contact and last message (ADR-0037).
 */
export async function fetchChatList({
	query,
	onlyUnread,
	cursor,
}: {
	query: string;
	onlyUnread: boolean;
	cursor?: ChatListCursor;
}): Promise<ChatListPage> {
	const result = await threadsService.fetchThreads({
		sort: '-last_msg_at',
		size: PAGE_SIZE,
		excludeTags: [
			ThreadTag.Snoozed,
		],
		fields: [
			'id',
			'unreadCount',
			'channel',
			'lastMsg',
			'members',
		],
		q: query || undefined,
		unread: onlyUnread || undefined,
		cursorId: cursor?.id,
		cursorValue: cursor?.value,
	});
	return {
		threads: result.items.map(
			({ id, unreadCount, channel, members, lastMsg }) => {
				const clientContact = findClientContact(members);
				return {
					id,
					unreadCount: unreadCount ?? 0,
					// an internal chat has no chat channel
					channel: channel?.name
						? {
								name: channel.name,
								type: toChatChannelType(channel.type),
							}
						: undefined,
					// a thread of a bot and the agent has no client
					clientContact: clientContact
						? {
								name: clientContact.name,
								username: clientContact.username,
							}
						: undefined,
					lastMessage: lastMsg && toLastMessage(lastMsg),
				};
			},
		),
		nextCursor: result.next ? result.nextCursor : undefined,
	};
}
