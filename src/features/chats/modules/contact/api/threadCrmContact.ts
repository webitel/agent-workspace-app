import { getDefaultInstance } from '@webitel/api-services/api/defaults';
import { applyTransform, notify } from '@webitel/api-services/api/transformers';
import { getWebitelImApiGatewayV1Threadmanagement } from '@webitel/api-services/gen-wire';
import type { WebitelImApiGatewayV1CrmContactSource } from '@webitel/api-services/gen-wire/models';

const threadManagement = getWebitelImApiGatewayV1Threadmanagement(
	getDefaultInstance(),
);

export interface ThreadContactCandidates {
	/** CRM contacts the backend identified for the thread, verified first */
	candidateIds: string[];
	/** the CRM contact bound to the thread, if any */
	crmContactId?: string;
}

/**
 * The thread's CRM contact and the contacts the backend identified for its
 * client. The backend binds the only verified candidate itself, so a bound
 * contact may come with no action of the agent's. A failed request notifies
 * the agent and is thrown to the caller.
 */
export async function loadThreadContactCandidates(
	threadId: string,
): Promise<ThreadContactCandidates> {
	try {
		const { data } =
			await threadManagement.threadManagementListContactCandidates(threadId);
		return {
			candidateIds: (data.candidates ?? [])
				.map(({ crm_contact_id }) => crm_contact_id)
				.filter((id): id is string => Boolean(id)),
			crmContactId: data.crm_contact_id || undefined,
		};
	} catch (err) {
		throw applyTransform(err, [
			notify,
		]);
	}
}

/**
 * Binds a CRM contact to the thread, telling the backend how the agent chose
 * it. With write access to the contact, the backend also links the thread's
 * IM contact to it, so the client is found by it next time. A failed request
 * notifies the agent and is thrown to the caller.
 */
export async function setThreadCrmContact(
	threadId: string,
	crmContactId: string,
	source: WebitelImApiGatewayV1CrmContactSource,
): Promise<void> {
	try {
		await threadManagement.threadManagementSetCrmContact(threadId, {
			crm_contact_id: crmContactId,
			source,
		});
	} catch (err) {
		throw applyTransform(err, [
			notify,
		]);
	}
}
