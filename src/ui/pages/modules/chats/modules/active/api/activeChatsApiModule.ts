import { ContactsAPI } from '@webitel/api-services/api';
import { getDefaultGetListResponse } from '@webitel/api-services/api/defaults';
import {
	applyTransform,
	merge,
	notify,
	snakeToCamel,
	translateError,
} from '@webitel/api-services/api/transformers';
import type { ApiModule } from '@webitel/api-services/api/types';
import type {
	WebitelContactsContact,
	WebitelImApiGatewayV1Thread,
} from '@webitel/api-services/gen/models';
import { getWebitelImApiGatewayV1Threadmanagement } from '@webitel/api-services/gen-wire';
import { ThreadManagementSearchQScope } from '@webitel/api-services/gen-wire/models';

import type { ChatChannelType } from '../../../../../../../features/chats/enums/ChatChannelType.enum';
import { findClientContact } from '../../../../../../../features/chats/scripts/findClientContact';
import { toChatChannelType } from '../../../../../../../features/chats/scripts/toChatChannelType';
import { toReadableUsername } from '../../../../../../../features/chats/scripts/toReadableUsername';

const DEFAULT_SORT = '+joined_at';

/**
 * Duration is counted from `joined_at`, so a longer duration
 * means an earlier `joined_at`.
 */
const SORT_ALIASES: Record<string, string> = {
	'+duration': '-joined_at',
	'-duration': '+joined_at',
};

/**
 * Columns are built from several thread fields, so the request always
 * asks for the full set instead of the table's column fields.
 * `joined_at` and `last_content_msg` come only when asked for.
 */
const API_FIELDS = [
	'id',
	'joined_at',
	'members',
	'last_content_msg',
	'channel',
	'queue',
	'crm_contact_id',
];

export interface ActiveChatRow {
	id: string;
	/**
	 * The name of the CRM contact picked for the thread, else the client's
	 * messenger name, else their username if a person can read it, else their
	 * phone. AC_02.06.02 reads the contact, then the username, then the phone
	 * (KI-69). Sorting and the search go by the client's name from the
	 * messenger, as the threads search has no CRM names.
	 */
	name: string;
	username: string;
	/** The name of the gate or application the client reached the thread through. */
	source: string;
	/** The type of that channel, which picks its logo; absent when unknown. */
	sourceType?: ChatChannelType;
	queue: string;
	/**
	 * The last message of the conversation: a system one ("Member added") is
	 * passed over. Empty when the thread has only system messages.
	 */
	message: string;
	/**
	 * When the agent joined the thread, i.e. accepted the chat. Absent when
	 * the agent is not a member of it.
	 */
	startedAt?: number;
	/** Seconds since `startedAt`; absent with it. */
	duration?: number;
	/**
	 * The CRM contact an operator picked for the thread, if one did and the
	 * agent may see it.
	 */
	crmContactId?: string;
}

/**
 * The names of the CRM contacts picked for the page's threads, by id, from one
 * request. The thread carries only the id: the IM backend keeps no copy of a
 * contact's name, which would go stale and skip the contact's access rights.
 * A contact the agent may not see is not returned, so it is not in the map; a
 * failed request (notified by api-services) leaves the map empty.
 */
const loadCrmContactNames = async (
	ids: string[],
): Promise<Map<string, string>> => {
	if (!ids.length) return new Map();

	try {
		const {
			items,
		}: {
			items: WebitelContactsContact[];
		} = await ContactsAPI.getList({
			id: ids,
			size: ids.length,
			fields: [
				'id',
				'name',
			],
		});

		return new Map(
			items
				.filter(({ id }) => Boolean(id))
				.map(({ id, name }) => [
					String(id),
					name?.commonName ?? '',
				]),
		);
	} catch {
		return new Map();
	}
};

/**
 * Duration is fixed at load time and is not updated live. A CRM contact that
 * did not come back from the contacts request counts as none: its row shows
 * the client's messenger name and opens as an unknown contact.
 */
const toActiveChatRow =
	(loadedAt: number, crmContactNames: Map<string, string>) =>
	(thread: WebitelImApiGatewayV1Thread): ActiveChatRow => {
		const client = findClientContact(thread.members);
		const startedAt = thread.joinedAt ? Number(thread.joinedAt) : undefined;
		// a returned contact without a name is '' here, still a contact
		const crmContactName = thread.crmContactId
			? crmContactNames.get(thread.crmContactId)
			: undefined;
		const crmContactId =
			crmContactName === undefined ? undefined : thread.crmContactId;

		return {
			id: thread.id ?? '',
			// KNOWN-ISSUE(KI-69, WS-44): messenger name before username, against the AC
			name:
				crmContactName ||
				client?.name ||
				toReadableUsername(client) ||
				client?.phone ||
				'',
			username: client?.username ?? '',
			source: thread.channel?.name ?? '',
			sourceType: toChatChannelType(thread.channel?.type),
			queue: thread.queue?.name ?? '',
			message: thread.lastContentMsg?.body ?? '',
			startedAt,
			duration:
				startedAt === undefined
					? undefined
					: Math.floor((loadedAt - startedAt) / 1000),
			crmContactId,
		};
	};

const toApiSort = (sort?: string) =>
	sort ? (SORT_ALIASES[sort] ?? sort) : DEFAULT_SORT;

/**
 * Adapts datalist table store params to ThreadManagement.Search.
 */
const getList = async (params: Record<string, unknown> = {}) => {
	const { page, size, sort, search } = params;

	let items: WebitelImApiGatewayV1Thread[];
	let next: boolean;

	try {
		const response =
			await getWebitelImApiGatewayV1Threadmanagement().threadManagementSearch({
				page: page as number | undefined,
				size: size as number | undefined,
				q: (search as string | undefined) || undefined,
				// the search goes by Name: the client, not the thread's subject,
				// variables or the agent's own name
				q_scope:
					ThreadManagementSearchQScope.ThreadSearchQueryScopeCounterparts,
				sort: toApiSort(sort as string | undefined),
				fields: API_FIELDS,
			});

		({ items, next } = applyTransform(response.data, [
			snakeToCamel(),
			merge(getDefaultGetListResponse()),
		]));
	} catch (err) {
		throw applyTransform(err, [
			translateError,
			notify,
		]);
	}

	// the page waits for the names, so a row does not change its name once shown
	const crmContactNames = await loadCrmContactNames([
		...new Set(
			items
				.map(({ crmContactId }) => crmContactId)
				.filter((id): id is string => Boolean(id)),
		),
	]);

	return {
		items: items.map(toActiveChatRow(Date.now(), crmContactNames)),
		next,
	};
};

export const activeChatsApiModule = {
	getList,
} satisfies ApiModule<ActiveChatRow>;
