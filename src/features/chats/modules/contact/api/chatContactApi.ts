import { getDefaultInstance } from '@webitel/api-services/api/defaults';
import { applyTransform, notify } from '@webitel/api-services/api/transformers';
import { getWebitelImApiGatewayV1Threadmanagement } from '@webitel/api-services/gen-wire';
import type { WebitelImApiGatewayV1CrmContactSource } from '@webitel/api-services/gen-wire/models';

const threadManagement = getWebitelImApiGatewayV1Threadmanagement(
	getDefaultInstance(),
);

export interface ChatContactCandidates {
	/** the contacts the backend identified for the chat's client, verified first */
	candidateIds: string[];
	/** the chat's Bound contact, if any */
	boundContactId?: string;
}

/**
 * The chat's Bound contact and its Contact candidates (ADR-0042). The backend
 * binds the only verified candidate itself, so a bound contact may come with
 * no action of the agent's. A failed request notifies the agent and is thrown
 * to the caller.
 */
export async function loadChatContactCandidates(
	threadId: string,
): Promise<ChatContactCandidates> {
	try {
		const { data } =
			await threadManagement.threadManagementListContactCandidates(threadId);
		return {
			candidateIds: (data.candidates ?? [])
				.map(({ crm_contact_id }) => crm_contact_id)
				.filter((id): id is string => Boolean(id)),
			boundContactId: data.crm_contact_id || undefined,
		};
	} catch (err) {
		throw applyTransform(err, [
			notify,
		]);
	}
}

/**
 * Makes a contact the chat's Bound contact, telling the backend how the agent
 * chose it. With write access to the contact, the backend also links the
 * chat client's IM contact to it, so the client is found by it next time. A
 * failed request notifies the agent and is thrown to the caller.
 */
export async function bindChatContact(
	threadId: string,
	contactId: string,
	source: WebitelImApiGatewayV1CrmContactSource,
): Promise<void> {
	try {
		await threadManagement.threadManagementSetCrmContact(threadId, {
			crm_contact_id: contactId,
			source,
		});
	} catch (err) {
		throw applyTransform(err, [
			notify,
		]);
	}
}
