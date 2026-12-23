import type { IThread, ThreadSearchResult } from '@webitel/chat-web-sdk';

/** Where the next page starts; handed back to the server unchanged (WMSG-515). */
export type ChatPreviewsListCursor = NonNullable<
	ThreadSearchResult['nextCursor']
>;

/** One page of the Active tab; no `nextCursor` means it was the last one. */
export interface ChatPreviewsListPage {
	threads: IThread[];
	nextCursor?: ChatPreviewsListCursor;
}
