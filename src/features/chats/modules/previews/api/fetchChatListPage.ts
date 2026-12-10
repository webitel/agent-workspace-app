import { type IThread, ThreadTag } from '@webitel/chat-web-sdk';

import { threadsService } from '../../../api/chatSdk';
import { ChatListTab } from '../enums/ChatListTab.enum';

export const CHAT_LIST_PAGE_SIZE = 20;

// newest message first: the order the sockets keep too, a message moving its
// chat to the top. The backend builds its cursor on this sort (WMSG-515)
const CHAT_LIST_SORT = '-last_msg_at';

// a row is drawn from its task; the thread brings only what the task lacks
const CHAT_LIST_FIELDS = [
	'id',
	'last_msg',
	'unread_count',
];

/**
 * Where a page of the chat list stopped: its last chat and that chat's sort
 * value as of the read. Handed back unchanged for the next page, so a chat
 * leaving the tab meanwhile does not shift it (WMSG-515).
 */
export interface ChatListCursor {
	id: string;
	/** missing when the chat has no value to sort by */
	value?: string;
}

export interface ChatListPageQuery {
	tab: ChatListTab;
	/** The agent's listed chats; a page never reaches past them. */
	threadIds: string[];
	query: string;
	onlyUnread: boolean;
	/** Where the previous page stopped; `null` reads the first one. */
	cursor: ChatListCursor | null;
}

export interface ChatListPageResult {
	threads: IThread[];
	/** Where this page stopped; `null` when it is the last one. */
	nextCursor: ChatListCursor | null;
}

// the backend leaves the cursor out on the last page; one without an id
// could not be handed back
const toNextCursor = (
	next: boolean | undefined,
	cursor:
		| {
				id?: string;
				value?: string;
		  }
		| undefined,
): ChatListCursor | null =>
	next && cursor?.id
		? {
				id: cursor.id,
				value: cursor.value,
			}
		: null;

/**
 * Reads one page of a chat list tab from the chat backend, scoped to the
 * agent's call-center chats (ADR-0037).
 */
export async function fetchChatListPage({
	tab,
	threadIds,
	query,
	onlyUnread,
	cursor,
}: ChatListPageQuery): Promise<ChatListPageResult> {
	// without ids the backend answers every thread of the agent, internal ones
	// included, so an agent with no chats is answered here
	if (!threadIds.length)
		return {
			threads: [],
			nextCursor: null,
		};

	const isSnoozedTab = tab === ChatListTab.Snoozed;
	const snoozed = [
		ThreadTag.Snoozed,
	];

	const { items, next, nextCursor } = await threadsService.fetchThreads({
		ids: threadIds,
		tags: isSnoozedTab ? snoozed : undefined,
		excludeTags: isSnoozedTab ? undefined : snoozed,
		// the Snoozed tab has no unread filter of its own (AC_02.02.04)
		unread: !isSnoozedTab && onlyUnread ? true : undefined,
		q: query || undefined,
		sort: CHAT_LIST_SORT,
		fields: CHAT_LIST_FIELDS,
		size: CHAT_LIST_PAGE_SIZE,
		cursorId: cursor?.id,
		cursorValue: cursor?.value,
	});

	return {
		threads: items ?? [],
		nextCursor: toNextCursor(next, nextCursor),
	};
}
