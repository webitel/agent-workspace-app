import { toReadableUsername } from './toReadableUsername';

/**
 * The Name of a chat in the Active and Closed tables: the name of the CRM
 * contact picked for the thread, else the client's messenger name, else their
 * username if a person can read it, else their phone. AC_02.06.02 and
 * AC_02.07.02 read the contact, then the username, then the phone.
 */
export function toChatTableName({
	crmContactName,
	client,
}: {
	crmContactName?: string;
	client?: {
		name?: string;
		username?: string;
		phone?: string;
		sub?: string;
		type?: string;
	};
}): string {
	// KNOWN-ISSUE(KI-69, WS-46): messenger name before username, against the AC
	return (
		crmContactName ||
		client?.name ||
		toReadableUsername(client) ||
		client?.phone ||
		''
	);
}
