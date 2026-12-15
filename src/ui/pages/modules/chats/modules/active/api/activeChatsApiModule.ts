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

import type { ChatChannelType } from '../../../../../../../features/chats/enums/ChatChannelType.enum';
import { findClientContact } from '../../../../../../../features/chats/scripts/findClientContact';
import { toChatChannelType } from '../../../../../../../features/chats/scripts/toChatChannelType';
import { toReadableUsername } from '../../../../../../../features/chats/scripts/toReadableUsername';

const DEFAULT_SORT = '+created_at';

/**
 * Duration is counted from `created_at`, so a longer duration
 * means an earlier `created_at`.
 */
const SORT_ALIASES: Record<string, string> = {
	'+duration': '-created_at',
	'-duration': '+created_at',
};

/**
 * Columns are built from several thread fields, so the request always
 * asks for the full set instead of the table's column fields.
 */
const API_FIELDS = [
	'id',
	'created_at',
	'members',
	'last_msg',
	'channel',
	'queue',
	'crm_contact_id',
];

export interface ActiveChatRow {
	id: string;
	/**
	 * The client's messenger name, else their username if a person can read
	 * it, else their phone (AC_02.06.02). The spec puts the identified CRM
	 * contact's name first, which the thread does not carry.
	 */
	name: string;
	username: string;
	/** The name of the gate or application the client reached the thread through. */
	source: string;
	/** The type of that channel, which picks its logo; absent when unknown. */
	sourceType?: ChatChannelType;
	queue: string;
	message: string;
	startedAt: number;
	duration: number;
	/** The CRM contact an operator picked for the thread, if one did. */
	crmContactId?: string;
}

/**
 * Duration is fixed at load time and is not updated live.
 */
const toActiveChatRow =
	(loadedAt: number) =>
	(thread: WebitelImApiGatewayV1Thread): ActiveChatRow => {
		const client = findClientContact(thread.members);
		const startedAt = Number(thread.createdAt);

		return {
			id: thread.id ?? '',
			name: client?.name || toReadableUsername(client) || client?.phone || '',
			username: client?.username ?? '',
			source: thread.channel?.name ?? '',
			sourceType: toChatChannelType(thread.channel?.type),
			queue: thread.queue?.name ?? '',
			message: thread.lastMsg?.body ?? '',
			startedAt,
			duration: Math.floor((loadedAt - startedAt) / 1000),
			crmContactId: thread.crmContactId || undefined,
		};
	};

const toApiSort = (sort?: string) =>
	sort ? (SORT_ALIASES[sort] ?? sort) : DEFAULT_SORT;

/**
 * Adapts datalist table store params to ThreadManagement.Search.
 */
const getList = async (params: Record<string, unknown> = {}) => {
	const { page, size, sort, search } = params;

	const listResponseHandler = (items: WebitelImApiGatewayV1Thread[]) =>
		items.map(toActiveChatRow(Date.now()));

	try {
		const response =
			await getWebitelImApiGatewayV1Threadmanagement().threadManagementSearch({
				page: page as number | undefined,
				size: size as number | undefined,
				q: (search as string | undefined) || undefined,
				sort: toApiSort(sort as string | undefined),
				fields: API_FIELDS,
			});

		const { items, next } = applyTransform(response.data, [
			snakeToCamel(),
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

export const activeChatsApiModule = {
	getList,
} satisfies ApiModule<ActiveChatRow>;
