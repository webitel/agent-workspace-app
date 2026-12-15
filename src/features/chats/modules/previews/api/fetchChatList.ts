import { ThreadTag } from '@webitel/chat-web-sdk';

import { threadsService } from '../../../api/chatSdk';
import type { ChatListCursor, ChatListPage } from '../types/ChatList.types';

/** Enough rows to fill the panel with room to scroll. */
const PAGE_SIZE = 20;

/**
 * One page of the Active tab: the agent's threads, newest last message first,
 * snoozed ones left to their own tab. Only ids and unread counts are read; the
 * row itself is drawn from the chat's task (ADR-0037).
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
		],
		q: query || undefined,
		unread: onlyUnread || undefined,
		cursorId: cursor?.id,
		cursorValue: cursor?.value,
	});
	return {
		threads: result.items.map(({ id, unreadCount }) => ({
			id,
			unreadCount: unreadCount ?? 0,
		})),
		nextCursor: result.next ? result.nextCursor : undefined,
	};
}
