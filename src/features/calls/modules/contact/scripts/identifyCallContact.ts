import { ContactsAPI } from '@webitel/api-services/api';
import type { WebitelContactsContact } from '@webitel/api-services/gen/models';
import type { Call } from 'webitel-sdk';

import { findContactsByNumber } from './findContactsByNumber';
import { getCallContactId } from './getCallContactId';

/**
 * Contact identification of a call, as in cc-workspaces: the contact already
 * linked to the call, loaded by its id, otherwise contacts found by the
 * client's number. The only match is linked to the call; several are left for
 * the agent to choose from. A failed request is thrown to the caller.
 *
 * `onFound` gets the found contacts before the only one is linked: the
 * socket event of that link may come before `setContact` resolves, and the
 * caller must know the contact then, not load it again.
 * [WS-186](https://webitel.atlassian.net/browse/WS-186)
 */
export async function identifyCallContact(
	call: Call,
	getCallById: (callId: string) => Call | undefined,
	onFound?: (contacts: WebitelContactsContact[]) => void,
): Promise<WebitelContactsContact[]> {
	const linkedContactId = getCallContactId(call, getCallById);
	if (linkedContactId) {
		const linkedContact: WebitelContactsContact = await ContactsAPI.get({
			itemId: linkedContactId,
		});
		return [
			linkedContact,
		];
	}

	const number = call.displayNumber;
	if (!number || call.hideNumber) return [];

	const contacts = await findContactsByNumber(number);
	onFound?.(contacts);

	if (contacts.length !== 1) return contacts;

	// KNOWN-ISSUE(KI-43): the automatic link has no call-state condition, so a
	// call still ringing gets linked
	try {
		await call.setContact(Number(contacts[0].id));
		return contacts;
	} catch (err) {
		// KNOWN-ISSUE(KI-42): `setContact` rejects with no displayable error, so a
		// failed automatic link only logs and looks like "nothing found"
		console.warn('[calls] linking the found contact failed', err);
		return [];
	}
}
