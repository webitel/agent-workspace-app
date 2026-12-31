import { ContactsAPI } from '@webitel/api-services/api';
import type {
	WebitelContactsContact,
	WebitelImApiGatewayV1Thread,
} from '@webitel/api-services/gen/models';

interface ContactsPage {
	items: WebitelContactsContact[];
}

/**
 * The names of the CRM contacts picked for a page's threads, by id, from one
 * request (none when no thread has a contact). The thread carries only the id:
 * the IM backend keeps no copy of a contact's name, which would go stale and
 * skip the contact's access rights. A contact the agent may not see is not
 * returned, so it is not in the map; a failed request (notified by
 * api-services) leaves the map empty. A returned contact without a name is ''.
 */
export async function loadCrmContactNames(
	threads: WebitelImApiGatewayV1Thread[],
): Promise<Map<string, string>> {
	const ids = [
		...new Set(
			threads
				.map(({ crmContactId }) => crmContactId)
				.filter((id): id is string => Boolean(id)),
		),
	];

	if (!ids.length) return new Map();

	try {
		const { items }: ContactsPage = await ContactsAPI.getList({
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
}
