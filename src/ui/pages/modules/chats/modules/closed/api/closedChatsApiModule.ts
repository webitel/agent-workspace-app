import {
	applyTransform,
	notify,
	translateError,
} from '@webitel/api-services/api/transformers';
import type { ApiModule } from '@webitel/api-services/api/types';
import { ThreadManagementSearchQScope } from '@webitel/api-services/gen-wire/models';
import { type ILeftThread, toChatMessage } from '@webitel/chat-web-sdk';

import { threadsService } from '../../../../../../../features/chats/api/chatSdk';
import type { ChatChannelType } from '../../../../../../../features/chats/enums/ChatChannelType.enum';
import { loadCrmContactNames } from '../../../../../../../features/chats/modules/contact/api/loadCrmContactNames';
import { findClientContact } from '../../../../../../../features/chats/scripts/findClientContact';
import { toChatChannelType } from '../../../../../../../features/chats/scripts/toChatChannelType';
import { toChatTableName } from '../../../../../../../features/chats/scripts/toChatTableName';
import { toLastMessage } from '../../../../../../../features/chats/scripts/toLastMessage';

const DEFAULT_SORT = '+created_at';

/**
 * The key ThreadManagement.SearchLeft sorts by for each sortable column. The
 * table keeps the agent's column order by the column's field, so a field is not
 * renamed after its key: the saved order would lose the column.
 */
const SORT_KEYS = new Map([
	[
		'name',
		'name',
	],
	[
		'channel_name',
		'channel_name',
	],
	[
		'queue_name',
		'queue_name',
	],
	[
		'started_at',
		'created_at',
	],
	[
		'ended_at',
		'updated_at',
	],
	[
		'duration',
		'duration',
	],
]);

/**
 * One row of the Closed tab: one of the agent's Membership periods in a thread
 * (ADR-0010). A thread the agent joined several times is several rows.
 */
export interface ClosedChatRow {
	/** The membership period's id (`thread.id` is the thread). */
	id: string;
	/**
	 * See toChatTableName. Sorting and the search go by the client's name from the
	 * messenger, as the left threads endpoint has no CRM names.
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
	/**
	 * The period's last ordinary message; empty when it has only system ones
	 * ("Member removed") or the last one was deleted.
	 */
	message: string;
	/** The thread for the Closed chat card. */
	thread: ILeftThread;
}

const toTimestamp = (value?: string) => {
	const timestamp = Number(value);
	return value && Number.isFinite(timestamp) ? timestamp : undefined;
};

/**
 * The endpoint returns a system message only for a period without ordinary
 * ones.
 */
const toLastMessageText = (lastMsg: ILeftThread['lastMsg']) => {
	if (!lastMsg) return '';

	const message = toChatMessage({
		...lastMsg,
		id: lastMsg.id ?? '',
	});

	return toLastMessage(message).body ?? '';
};

const toClosedChatRow = ({
	thread,
	crmContactNames,
}: {
	thread: ILeftThread;
	crmContactNames: Map<string, string>;
}): ClosedChatRow => {
	const client = findClientContact(thread.members);
	const startedAt = toTimestamp(thread.createdAt);
	// KNOWN-ISSUE(KI-82, WS-46): when the agent left, post-processing likely included
	const endedAt = toTimestamp(thread.updatedAt);
	const crmContactName = thread.crmContactId
		? crmContactNames.get(thread.crmContactId)
		: undefined;

	return {
		id: thread.membershipId ?? thread.id,
		name: toChatTableName({
			crmContactName,
			client,
		}),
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
		message: toLastMessageText(thread.lastMsg),
		thread,
	};
};

const toApiSort = (sort = '') => {
	const key = SORT_KEYS.get(sort.slice(1));
	return key ? `${sort[0]}${key}` : DEFAULT_SORT;
};

/**
 * Adapts datalist table store params to the SDK's searchLeft, which takes
 * paging, a sort and the tab's search text.
 */
const getList = async (params: Record<string, unknown> = {}) => {
	const { page, size, sort, search } = params;

	let items: ILeftThread[];
	let next: boolean;

	try {
		({ items, next } = await threadsService.searchLeft({
			page: page as number | undefined,
			size: size as number | undefined,
			q: (search as string | undefined) || undefined,
			// the search goes by Name: the client, not the thread's subject
			qScope: ThreadManagementSearchQScope.ThreadSearchQueryScopeCounterparts,
			sort: toApiSort(sort as string | undefined),
		}));
	} catch (err) {
		throw applyTransform(err, [
			translateError,
			notify,
		]);
	}

	// the page waits for the names, so a row does not change its name once shown
	const crmContactNames = await loadCrmContactNames(items);

	return {
		items: items.map((thread) =>
			toClosedChatRow({
				thread,
				crmContactNames,
			}),
		),
		next,
	};
};

export const closedChatsApiModule = {
	getList,
} satisfies ApiModule<ClosedChatRow>;
