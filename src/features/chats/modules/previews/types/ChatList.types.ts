import type { ThreadSearchResult } from '@webitel/chat-web-sdk';

/** Where the next page starts; handed back to the server unchanged (WMSG-515). */
export type ChatListCursor = NonNullable<ThreadSearchResult['nextCursor']>;

export interface ChatListThread {
	id: string;
	unreadCount: number;
}

/** One page of the Active tab; no `nextCursor` means it was the last one. */
export interface ChatListPage {
	threads: ChatListThread[];
	nextCursor?: ChatListCursor;
}
