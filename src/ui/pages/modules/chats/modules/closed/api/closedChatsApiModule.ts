import {
	applyTransform,
	notify,
	translateError,
} from '@webitel/api-services/api/transformers';
import type { ApiModule } from '@webitel/api-services/api/types';
import type { ILeftThread } from '@webitel/chat-web-sdk';

import { threadsService } from '../../../../../../../features/chats/api/chatSdk';
import type { ChatChannelType } from '../../../../../../../features/chats/enums/ChatChannelType.enum';
import { findClientContact } from '../../../../../../../features/chats/scripts/findClientContact';
import { toChatChannelType } from '../../../../../../../features/chats/scripts/toChatChannelType';
import { toReadableUsername } from '../../../../../../../features/chats/scripts/toReadableUsername';

const DEFAULT_SORT = '+created_at';

/**
 * The keys ThreadManagement.SearchLeft sorts by that the table has a column
 * for.
 */
const SORTABLE_FIELDS = new Set([
	'name',
	'channel_name',
	'queue_name',
	'created_at',
	'updated_at',
	'duration',
]);

/**
 * One row of the Closed tab: one of the agent's Membership periods in a thread
 * (ADR-0010). A thread the agent joined several times is several rows.
 */
export interface ClosedChatRow {
	/** The membership period's id (`thread.id` is the thread). */
	id: string;
	/**
	 * The client's messenger name, else their username if a person can read
	 * it, else their phone (AC_02.07.02).
	 */
	name: string;
	username: string;
	/** The name of the gate or application the client reached the thread through. */
	source: string;
	/** The type of that channel, which picks its logo; absent when unknown. */
	sourceType?: ChatChannelType;
	/** The queue the chat reached the agent through in this period. */
	queue: string;
	/** When the agent joined: the period's `created_at`. */
	startedAt?: number;
	/** When the agent left: the period's `updated_at`. */
	endedAt?: number;
	/** The period's length, in seconds. */
	duration?: number;
	/** The period's last message, as the endpoint returns it. */
	message: string;
	/** The thread for the Closed chat card. */
	thread: ILeftThread;
}

const toTimestamp = (value?: string) => {
	const timestamp = Number(value);
	return value && Number.isFinite(timestamp) ? timestamp : undefined;
};

const toClosedChatRow = (thread: ILeftThread): ClosedChatRow => {
	const client = findClientContact(thread.members);
	const startedAt = toTimestamp(thread.createdAt);
	const endedAt = toTimestamp(thread.updatedAt);

	return {
		id: thread.membershipId ?? thread.id ?? '',
		name: client?.name || toReadableUsername(client) || client?.phone || '',
		username: client?.username ?? '',
		source: thread.channel?.name ?? '',
		sourceType: toChatChannelType(thread.channel?.type),
		queue: thread.queue?.name ?? '',
		startedAt,
		endedAt,
		duration:
			startedAt === undefined || endedAt === undefined
				? undefined
				: Math.floor((endedAt - startedAt) / 1000),
		message: thread.lastMsg?.body ?? '',
		thread,
	};
};

const toApiSort = (sort?: string) =>
	sort && SORTABLE_FIELDS.has(sort.replace(/^[+-]/, '')) ? sort : DEFAULT_SORT;

/**
 * Adapts datalist table store params to the SDK's searchLeft, which takes
 * paging and a sort.
 */
const getList = async (params: Record<string, unknown> = {}) => {
	const { page, size, sort } = params;

	try {
		// KNOWN-ISSUE(KI-20, WS-45): the tab's search text is not sent
		const { items, next } = await threadsService.searchLeft({
			page: page as number | undefined,
			size: size as number | undefined,
			sort: toApiSort(sort as string | undefined),
		});

		return {
			items: items.map(toClosedChatRow),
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
