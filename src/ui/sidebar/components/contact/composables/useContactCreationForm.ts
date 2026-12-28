import { ContactsAPI } from '@webitel/api-services/api';
import type { WebitelContactsContact } from '@webitel/api-services/gen/models';
import { computed, type MaybeRefOrGetter, ref, toValue, watch } from 'vue';

import type { NewContactDraft } from '../contact-create-form.types';
import { useContactCreation } from './useContactCreation';

/**
 * The create form of a communication's right panel, a call's or a chat's: a
 * contact saved in it is linked to that communication at once, through the
 * same link as SELECT (as cc-workspaces does, WTEL-10527), so the panel then
 * shows it as the communication's contact (ADR-0032, ADR-0042).
 */
export function useContactCreationForm({
	communicationId,
	isActive,
	link,
}: {
	/** the call or the chat the panel shows */
	communicationId: MaybeRefOrGetter<string>;
	/** whether contacts can be created and linked in it now */
	isActive: MaybeRefOrGetter<boolean>;
	/** links a loaded contact to the communication, as SELECT does */
	link: (contact: WebitelContactsContact) => Promise<unknown>;
}) {
	// TECH-DEBT(TD-17): saving state per panel, not per call or chat
	const { isSaving, createContact } = useContactCreation();

	/**
	 * @author Oleksandr Palonnyi
	 * The form stays, saving, until the created contact is linked: closed earlier,
	 * it would show the old Unknown card with CREATE for the length of the socket
	 * round trip, an invitation to create the contact twice
	 * [WS-82](https://webitel.atlassian.net/browse/WS-82) [NWS][FE] US_07.06. Картка Контакту. Створити контакт
	 */
	const isLinking = ref(false);
	const isCreateFormSaving = computed(() => isSaving.value || isLinking.value);

	const isCreateFormOpen = ref(false);

	function openCreateForm() {
		isCreateFormOpen.value = true;
	}

	function closeCreateForm() {
		isCreateFormOpen.value = false;
	}

	/**
	 * @author Oleksandr Palonnyi
	 * SELECT links a loaded contact, so the new one is read by its id first.
	 * Only to the communication it was created for: if the agent has moved to
	 * another one or this one has ended meanwhile, the contact is created and
	 * left unlinked (ADR-0032)
	 * [WS-82](https://webitel.atlassian.net/browse/WS-82) [NWS][FE] US_07.06. Картка Контакту. Створити контакт
	 */
	async function saveContact(draft: NewContactDraft) {
		const id = toValue(communicationId);
		const isStillOpen = () =>
			toValue(communicationId) === id && toValue(isActive);

		const createdContactId = await createContact(draft);
		if (!createdContactId || !isStillOpen()) return;

		isLinking.value = true;
		try {
			const createdContact: WebitelContactsContact = await ContactsAPI.get({
				itemId: createdContactId,
			});
			if (!isStillOpen()) return;
			await link(createdContact);
		} catch {
			/**
			 * @author Oleksandr Palonnyi
			 * api-services has notified the agent; the contact is created and left unlinked, as a failed SELECT leaves it
			 * [WS-82](https://webitel.atlassian.net/browse/WS-82) [NWS][FE] US_07.06. Картка Контакту. Створити контакт
			 */
		} finally {
			isLinking.value = false;
			if (toValue(communicationId) === id) closeCreateForm();
		}
	}

	// a form left open must not carry over to another call or chat
	watch(() => toValue(communicationId), closeCreateForm);

	/**
	 * @author Oleksandr Palonnyi
	 * creating is offered only while the communication is active, so its end closes a form left open
	 * [WS-82](https://webitel.atlassian.net/browse/WS-82) [NWS][FE] US_07.06. Картка Контакту. Створити контакт
	 */
	// KNOWN-ISSUE(KI-67, WS-195): the card's add form stays open, this one closes
	watch(
		() => toValue(isActive),
		(active) => {
			if (!active) closeCreateForm();
		},
	);

	return {
		isCreateFormOpen,
		isCreateFormSaving,
		openCreateForm,
		closeCreateForm,
		saveContact,
	};
}
