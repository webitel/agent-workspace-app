import type { ThreadSearchResult } from '@webitel/chat-web-sdk';
import type {
	LastMessage,
	PreviewChannel,
	PreviewClientContact,
} from './ChatPreview.types';

/** Where the next page starts; handed back to the server unchanged (WMSG-515). */
export type ChatListCursor = NonNullable<ThreadSearchResult['nextCursor']>;

export interface ChatListThread {
	id: string;
	unreadCount: number;
	channel?: PreviewChannel;
	clientContact?: PreviewClientContact;
	/** Absent when the page brought none; the row then reads it from history. */
	lastMessage?: LastMessage;
}

/** One page of the Active tab; no `nextCursor` means it was the last one. */
export interface ChatListPage {
	threads: ChatListThread[];
	nextCursor?: ChatListCursor;
}
