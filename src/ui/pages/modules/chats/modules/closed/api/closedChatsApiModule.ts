import { getDefaultGetListResponse } from '@webitel/api-services/api/defaults';
import {
	applyTransform,
	merge,
	notify,
	snakeToCamel,
	translateError,
} from '@webitel/api-services/api/transformers';
import type { ApiModule } from '@webitel/api-services/api/types';
import type { WebitelImApiGatewayV1Thread } from '@webitel/api-services/gen/models';
import { getWebitelImApiGatewayV1Threadmanagement } from '@webitel/api-services/gen-wire';
import type { ThreadModel } from '@webitel/chat-web-sdk';

import type { ChatChannelType } from '../../../../../../../features/chats/enums/ChatChannelType.enum';
import { findClientContact } from '../../../../../../../features/chats/scripts/findClientContact';
import { toChatChannelType } from '../../../../../../../features/chats/scripts/toChatChannelType';
import { toReadableUsername } from '../../../../../../../features/chats/scripts/toReadableUsername';

const DEFAULT_SORT = '+created_at';

/**
 * The keys ThreadManagement.SearchLeft sorts by that the table has a column
 * for. There is none for the client's name: the endpoint sorts by the thread's
 * subject, which is not the client.
 */
const SORTABLE_FIELDS = new Set([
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
	/** The membership period's id. */
	id: string;
	/** The thread the period belongs to: the Closed chat that opens from the row. */
	threadId: string;
	/**
	 * The client's messenger name, else their username if a person can read
	 * it, else their phone (AC_02.07.02). The spec puts the identified CRM
	 * contact's name first, which the thread does not carry.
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
	/**
	 * The CRM contact an operator picked for the thread, if one did. It is the
	 * thread's as it is now, not the period's: every row of a thread has the
	 * same one.
	 */
	crmContactId?: string;
	/** The thread for the Closed chat card, under the thread's own id. */
	thread: ThreadModel;
}

const toTimestamp = (value?: string) => {
	const timestamp = Number(value);
	return value && Number.isFinite(timestamp) ? timestamp : undefined;
};

const toClosedChatRow = (
	period: WebitelImApiGatewayV1Thread,
): ClosedChatRow => {
	const client = findClientContact(period.members);
	const threadId = period.threadId || period.id || '';
	const startedAt = toTimestamp(period.createdAt);
	const endedAt = toTimestamp(period.updatedAt);

	return {
		id: period.id ?? '',
		threadId,
		name: client?.name || toReadableUsername(client) || client?.phone || '',
		username: client?.username ?? '',
		source: period.channel?.name ?? '',
		sourceType: toChatChannelType(period.channel?.type),
		queue: period.queue?.name ?? '',
		startedAt,
		endedAt,
		duration:
			startedAt === undefined || endedAt === undefined
				? undefined
				: Math.floor((endedAt - startedAt) / 1000),
		message: period.lastMsg?.body ?? '',
		crmContactId: period.crmContactId || undefined,
		// the card reads the history by the thread's id: the period's id
		// returns none
		thread: {
			...period,
			id: threadId,
		} as ThreadModel,
	};
};

const toApiSort = (sort?: string) =>
	sort && SORTABLE_FIELDS.has(sort.replace(/^[+-]/, '')) ? sort : DEFAULT_SORT;

/**
 * Adapts datalist table store params to ThreadManagement.SearchLeft, which
 * takes paging and a sort. The tab's search text is not sent: the endpoint's
 * `q` is not in its params and matches the thread's subject, not the client.
 */
const getList = async (params: Record<string, unknown> = {}) => {
	const { page, size, sort } = params;

	const listResponseHandler = (items: WebitelImApiGatewayV1Thread[]) =>
		items.map(toClosedChatRow);

	try {
		const response =
			await getWebitelImApiGatewayV1Threadmanagement().threadManagementSearchLeft(
				{
					page: page as number | undefined,
					size: size as number | undefined,
					sort: toApiSort(sort as string | undefined),
				},
			);

		const { items, next } = applyTransform(response.data, [
			// variables are the user's own names and values: kept as sent, as in the
			// SDK's Threads.api
			snakeToCamel([
				'variables',
			]),
			merge(getDefaultGetListResponse()),
		]);

		return {
			items: applyTransform(items, [
				listResponseHandler,
			]),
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
