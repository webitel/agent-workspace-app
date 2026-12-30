import type { IContact } from '../../../types/ChatSession.types';
import type { TransferBotRow } from '../types/ChatTransfer.types';

/**
 * A bot joins the thread by its issuer and subject, so a contact missing
 * either is no transfer target and is left out. The IM contact has no field
 * for a description, so it is read from the metadata
 */
export function toTransferBotRows(contacts: IContact[]): TransferBotRow[] {
	return contacts.flatMap((contact) =>
		contact.id && contact.iss && contact.sub
			? [
					{
						id: contact.id,
						name: contact.name ?? '',
						// KNOWN-ISSUE(KI-29, WS-48): уточнити в BE, де лежить опис бота: окремого поля в IM contact немає, зараз беремо metadata.description
						description: contact.metadata?.description ?? '',
						iss: contact.iss,
						sub: contact.sub,
					},
				]
			: [],
	);
}
