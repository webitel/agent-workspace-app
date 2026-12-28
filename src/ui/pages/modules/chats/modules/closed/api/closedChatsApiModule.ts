import {
	applyTransform,
	notify,
	translateError,
} from '@webitel/api-services/api/transformers';
import type { ApiModule } from '@webitel/api-services/api/types';
import type { ILeftThread } from '@webitel/chat-web-sdk';

import { threadsService } from '../../../../../../../features/chats/api/chatSdk';
import { findClientContact } from '../../../../../../../features/chats/scripts/findClientContact';
import { toChatSource } from '../../../../../../../features/chats/scripts/toChatSource';
import type { ChatSource } from '../../../../../../../features/chats/types/ChatSource.types';

/**
 * Columns the backend does not return for a left thread yet stay empty:
 * startedAt, endedAt, duration and message. They are never approximated from
 * `createdAt` or `lastMsg`, which describe the whole thread, not the agent's
 * membership period.
 */
export interface ClosedChatRow {
	/** the agent's membership period (`thread.id` is the thread): one row per period */
	id: string;
	name: string;
	username: string;
	source?: ChatSource;
	queue?: string;
	// KNOWN-ISSUE(KI-19, WS-45): no membership period or last message
	startedAt?: number;
	endedAt?: number;
	duration?: number;
	message?: string;
	thread: ILeftThread;
}

const toClosedChatRow = (thread: ILeftThread): ClosedChatRow => {
	const client = findClientContact(thread.members);

	return {
		id: thread.membershipId ?? thread.id ?? '',
		name: client?.name || client?.username || '',
		username: client?.username ?? '',
		source: toChatSource(thread.channel),
		queue: thread.queue?.name || undefined,
		thread,
	};
};

/**
 * The only keys ThreadManagement.SearchLeft sorts by that the table has a
 * column for: source (the channel) and queue, by name.
 */
// KNOWN-ISSUE(KI-19, WS-45): no membership period or last message
const SORTABLE_FIELDS = new Set([
	'channel_name',
	'queue_name',
]);

const toApiSort = (sort?: string) =>
	sort && SORTABLE_FIELDS.has(sort.replace(/^[+-]/, '')) ? sort : undefined;

/**
 * Adapts datalist table store params to ThreadManagement.SearchLeft, which
 * takes paging and a sort, but no search text.
 *
 * A thread a task backs is an active chat (ADR-0010), offered or accepted, so
 * it is dropped from the closed ones: the chat window treats it the same way.
 */
const getList = async (params: Record<string, unknown> = {}) => {
	const { page, size, sort, taskThreadIds } = params;

	const activeThreadIds = new Set(taskThreadIds as string[] | undefined);

	try {
		// KNOWN-ISSUE(KI-20, WS-96): SearchLeft takes no search text
		const { items, next } = await threadsService.searchLeft({
			page: page as number | undefined,
			size: size as number | undefined,
			sort: toApiSort(sort as string | undefined),
		});

		return {
			items: items
				.filter(({ id }) => !activeThreadIds.has(id ?? ''))
				.map(toClosedChatRow),
			next,
		};
	} catch (err) {
		throw applyTransform(err, [
			translateError,
			notify,
		]);
	}
};

export const closedChatsApiModule = {
	getList,
} satisfies ApiModule<ClosedChatRow>;
