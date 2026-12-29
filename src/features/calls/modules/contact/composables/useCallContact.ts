import {
	EngineSystemSettingName,
	type WebitelContactsContact,
} from '@webitel/api-services/gen/models';
import { computed, type MaybeRefOrGetter, ref, toValue, watch } from 'vue';
import type { Call } from 'webitel-sdk';
import { useContactSearch } from '../../../../../ui/sidebar/components/contact/composables/useContactSearch';
import {
	createContactReloader,
	replaceContact,
} from '../../../../../ui/sidebar/components/contact/scripts/createContactReloader';
import { useSystemSettingsStore } from '../../../../system-settings/store/systemSettings';
import { useCallsStore } from '../../../store/calls';
import { getCallContactId } from '../scripts/getCallContactId';
import { identifyCallContact } from '../scripts/identifyCallContact';

export function useCallContact(call: MaybeRefOrGetter<Call>) {
	const callsStore = useCallsStore();
	const systemSettingsStore = useSystemSettingsStore();

	const identifiedContacts = ref<WebitelContactsContact[]>([]);
	const isIdentifying = ref(false);

	/**
	 * The call is linked to a contact that failed to load (no access, network).
	 * It is not "no contact": the panel must not offer the Unknown contact for a
	 * linked call. api-services notifies the agent of the failure.
	 * [WS-186](https://webitel.atlassian.net/browse/WS-186)
	 */
	const hasLinkedContactFailed = ref(false);

	const { searchedContacts, isSearching, isSearchActive, resetSearch, search } =
		useContactSearch();

	/**
	 * @author Oleksandr Palonnyi
	 * the agent's search replaces the identification result while it is active, since it is what they are looking at
	 * [WS-76](https://webitel.atlassian.net/browse/WS-76)
	 */
	const contacts = computed(
		() => searchedContacts.value ?? identifiedContacts.value,
	);
	const isLoading = computed(() => isIdentifying.value || isSearching.value);

	/**
	 * @author Oleksandr Palonnyi
	 * the agent's search shows its own result over the unavailable linked contact; clearing the query brings it back, as there is no Cancel (ADR-0035)
	 * [WS-182](https://webitel.atlassian.net/browse/WS-182)
	 */
	const isLinkedContactUnavailable = computed(
		() => hasLinkedContactFailed.value && !isSearchActive.value,
	);

	// as in cc-workspaces: a hidden contact is neither shown nor searched for
	// TECH-DEBT(TD-14): search by number written twice
	const isContactHidden = computed(
		() =>
			toValue(call).hideContact ||
			Boolean(
				systemSettingsStore.settings[EngineSystemSettingName.WbtHideContact],
			),
	);

	/**
	 * Watched along with the call: a contact linked while the call is open
	 * (by our own `setContact`, by another agent, or by a transfer) replaces
	 * whatever the search found or is still looking for, as in cc-workspaces.
	 */
	const linkedContactId = computed(() =>
		getCallContactId(toValue(call), callsStore.getCallById),
	);

	/**
	 * @author Oleksandr Palonnyi
	 * a new identification result (another call, a contact linked meanwhile) ends the search of the previous one
	 * [WS-76](https://webitel.atlassian.net/browse/WS-76)
	 */
	/**
	 * What the number search found while the identification still runs (the
	 * only match is being linked). Not shown: a failed link counts as no contact
	 * found, and the panel shows the Unknown contact.
	 * [WS-186](https://webitel.atlassian.net/browse/WS-186)
	 */
	let pendingContacts: WebitelContactsContact[] = [];

	/**
	 * @author Oleksandr Palonnyi
	 * The contacts being linked, per link in flight. Kept per link:
	 * the panel outlives a call, and the SDK's socket requests have no timeout,
	 * so a hung link must block SELECT only on its own call. The contact is kept
	 * because one created in the panel is in no list yet: a socket event that
	 * comes before `setContact` resolves would load it a second time, behind the loader.
	 * [WS-78](https://webitel.atlassian.net/browse/WS-78) [NWS][FE] US_07.04. Картка Контакту. Знайдено кілька контактів
	 * [WS-82](https://webitel.atlassian.net/browse/WS-82) [NWS][FE] US_07.06. Картка Контакту. Створити контакт
	 */
	const linkingContacts = new Map<number, WebitelContactsContact>();

	// the calls with a SELECT in flight: a second press is ignored
	const selectingCallIds = new Set<string>();

	// the newest link sent, per call: only its answer is shown
	let lastLinkId = 0;
	const newestLinkIds = new Map<string, number>();

	/**
	 * A contact the panel already holds: shown, searched, or found and being
	 * linked. The socket event of a link made here may come before
	 * `setContact` resolves, as the SDK does not order a reply and an event, so
	 * the link is looked up in all of them.
	 * [WS-186](https://webitel.atlassian.net/browse/WS-186)
	 */
	const findKnownContact = (contactId: string) =>
		[
			...(searchedContacts.value ?? []),
			...identifiedContacts.value,
			...pendingContacts,
			...linkingContacts.values(),
		].find(({ id }) => id === contactId);

	const showResult = (result: WebitelContactsContact[]) => {
		resetSearch();
		pendingContacts = [];
		identifiedContacts.value = result;
		hasLinkedContactFailed.value = false;
		isIdentifying.value = false;
	};

	const showLinkedContactFailed = () => {
		showResult([]);
		hasLinkedContactFailed.value = true;
	};

	/**
	 * The card added a phone or an email to a contact the panel holds: it is
	 * reloaded and put in its place in every list that holds it, so switching
	 * away from it and back keeps what was added
	 * [WS-186](https://webitel.atlassian.net/browse/WS-186)
	 */
	// TECH-DEBT(TD-27): misses the contact being linked
	const reloadContact = createContactReloader((contact) => {
		identifiedContacts.value = replaceContact(
			identifiedContacts.value,
			contact,
		);
		if (searchedContacts.value)
			searchedContacts.value = replaceContact(searchedContacts.value, contact);
		pendingContacts = replaceContact(pendingContacts, contact);
	});

	let lastRequestId = 0;

	const identify = async () => {
		const requestId = ++lastRequestId;
		const isStale = () => requestId !== lastRequestId;
		const currentCall = toValue(call);

		if (isContactHidden.value) return showResult([]);

		/**
		 * The contact linked here (the only one found, the agent's SELECT), or one
		 * of the found contacts linked by someone else, is already loaded: the
		 * socket event that links it shows it at once, with no request and no
		 * loader. Any other linked contact is loaded by its id.
		 * [WS-186](https://webitel.atlassian.net/browse/WS-186)
		 */
		const linkedId = linkedContactId.value;
		const knownLinkedContact = linkedId
			? findKnownContact(linkedId)
			: undefined;
		if (knownLinkedContact)
			return showResult([
				knownLinkedContact,
			]);

		resetSearch();
		pendingContacts = [];
		identifiedContacts.value = [];
		hasLinkedContactFailed.value = false;
		isIdentifying.value = true;

		try {
			const identifiedResult = await identifyCallContact(
				currentCall,
				callsStore.getCallById,
				(foundContacts) => {
					if (!isStale()) pendingContacts = foundContacts;
				},
			);
			if (!isStale()) showResult(identifiedResult);
		} catch {
			// error notification is shown by api-services; a failed load of the
			// linked contact is not a failed search
			if (isStale()) return;
			if (linkedId) showLinkedContactFailed();
			else showResult([]);
		}
	};

	/**
	 * Links the contact the agent chose among several found, or created in the
	 * panel. Shown at once, as
	 * the only found contact is, without waiting for the socket event.
	 */
	const linkContact = async (
		currentCall: Call,
		contact: WebitelContactsContact,
	) => {
		const linkId = ++lastLinkId;
		linkingContacts.set(linkId, contact);
		newestLinkIds.set(currentCall.id, linkId);
		// a search started meanwhile (another call opened) owns the result
		const requestId = lastRequestId;

		try {
			// KNOWN-ISSUE(KI-46, WTEL-10527): not sent to the post-processing flow
			await currentCall.setContact(Number(contact.id));
			if (
				requestId === lastRequestId &&
				newestLinkIds.get(currentCall.id) === linkId
			)
				showResult([
					contact,
				]);
		} catch (err) {
			// KNOWN-ISSUE(KI-42): a failed link is not shown
			// as in cc-workspaces, the agent is not notified; the list stays to try again
			console.warn('[calls] linking the selected contact failed', err);
		} finally {
			linkingContacts.delete(linkId);
			if (newestLinkIds.get(currentCall.id) === linkId)
				newestLinkIds.delete(currentCall.id);
		}
	};

	const selectContact = async (contact: WebitelContactsContact) => {
		const currentCall = toValue(call);
		if (selectingCallIds.has(currentCall.id)) return;
		selectingCallIds.add(currentCall.id);
		try {
			await linkContact(currentCall, contact);
		} finally {
			selectingCallIds.delete(currentCall.id);
		}
	};

	/**
	 * A contact created in the panel is linked at once, even while a SELECT is
	 * still linking: being sent later, it is the link shown, so it replaces the
	 * selected one, and a SELECT that hangs does not hold it up.
	 */
	const linkCreatedContact = (contact: WebitelContactsContact) =>
		linkContact(toValue(call), contact);

	watch(
		[
			() => toValue(call).id,
			linkedContactId,
			isContactHidden,
		],
		identify,
		{
			immediate: true,
		},
	);

	return {
		contacts,
		isLoading,
		isContactHidden,
		isLinkedContactUnavailable,
		isSearchActive,
		selectContact,
		linkCreatedContact,
		reloadContact,
		search,
	};
}
