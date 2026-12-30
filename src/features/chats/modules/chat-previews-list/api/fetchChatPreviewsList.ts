import { ThreadManagementSearchQScope } from '@webitel/api-services/gen-wire/models';
import { THREAD_PREVIEW_FIELDS, ThreadTag } from '@webitel/chat-web-sdk';

import { threadsService } from '../../../api/chatSdk';
import type {
	ChatPreviewsListCursor,
	ChatPreviewsListPage,
} from '../types/ChatPreviewsList.types';

/** Enough items to fill the panel with room to scroll. */
const PAGE_SIZE = 20;

/**
 * One page of the Active tab: the agent's call-center threads, newest last
 * message first, snoozed ones left to their own tab, with what the previews
 * need to draw their items (ADR-0046).
 */
export async function fetchChatPreviewsList({
	query,
	onlyUnread,
	cursor,
}: {
	query: string;
	onlyUnread: boolean;
	cursor?: ChatPreviewsListCursor;
}): Promise<ChatPreviewsListPage> {
	const result = await threadsService.fetchThreads({
		sort: '-last_msg_at',
		size: PAGE_SIZE,
		// KNOWN-ISSUE(KI-80, WMSG-515): the server answers with no threads
		// KNOWN-ISSUE(KI-81, WS-55): leaves out a chat in post-processing
		queued: true,
		excludeTags: [
			ThreadTag.Snoozed,
		],
		fields: [
			...THREAD_PREVIEW_FIELDS,
		],
		q: query || undefined,
		// the search goes by the client's name (AC_02.01.03), not the thread's
		// subject, variables or the agent's own name
		qScope: ThreadManagementSearchQScope.ThreadSearchQueryScopeCounterparts,
		unread: onlyUnread || undefined,
		cursorId: cursor?.id,
		cursorValue: cursor?.value,
	});
	return {
		threads: result.items,
		nextCursor: result.nextCursor,
	};
}
