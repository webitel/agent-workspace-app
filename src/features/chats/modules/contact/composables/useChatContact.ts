import { ContactsAPI } from '@webitel/api-services/api';
import {
	EngineSystemSettingName,
	type WebitelContactsContact,
} from '@webitel/api-services/gen/models';
import { WebitelImApiGatewayV1CrmContactSource as CrmContactSource } from '@webitel/api-services/gen-wire/models';
import { computed, type MaybeRefOrGetter, ref, toValue, watch } from 'vue';
import { useContactSearch } from '../../../../../ui/sidebar/components/contact/composables/useContactSearch';
import { CONTACT_FIELDS } from '../../../../../ui/sidebar/components/contact/constants/contactFields';
import {
	createContactReloader,
	replaceContact,
} from '../../../../../ui/sidebar/components/contact/scripts/createContactReloader';
import { useSystemSettingsStore } from '../../../../system-settings/store/systemSettings';
import {
	bindChatContact,
	loadChatContactCandidates,
} from '../api/chatContactApi';

/**
 * The candidates' contacts, listed as the backend lists the candidates,
 * verified ones first. The contacts API sorts what it returns by name, so the
 * answer is put back into the candidates' sequence.
 */
async function loadCandidateContacts(
	ids: string[],
): Promise<WebitelContactsContact[]> {
	const {
		items,
	}: {
		items: WebitelContactsContact[];
	} = await ContactsAPI.getList({
		id: ids,
		size: ids.length,
		fields: CONTACT_FIELDS,
	});
	return ids
		.map((id) => items.find((contact) => contact.id === id))
		.filter((contact): contact is WebitelContactsContact => Boolean(contact));
}

/**
 * The contact of a chat for the right panel (ADR-0041). The backend
 * identifies the client: the contact bound to the thread is shown, otherwise
 * the candidates it found, verified first, for the agent to SELECT one. The
 * agent may also search contacts, and a contact created in the panel is bound
 * the same way. Nothing is bound here unasked: the backend binds the only
 * verified candidate itself.
 */
export function useChatContact(threadId: MaybeRefOrGetter<string>) {
	const systemSettingsStore = useSystemSettingsStore();

	// the chat's Bound contact, else its Contact candidates (ADR-0041)
	const boundContact = ref<WebitelContactsContact | null>(null);
	const candidates = ref<WebitelContactsContact[]>([]);
	const isLoadingCandidates = ref(false);

	/**
	 * The thread is bound to a contact that failed to load (no access,
	 * network). It is not "no contact": the panel must not offer the Unknown
	 * contact for it. api-services notifies the agent of the failure.
	 */
	const hasBoundContactFailed = ref(false);

	const { searchedContacts, isSearching, isSearchActive, resetSearch, search } =
		useContactSearch();

	// the bound contact alone, else the candidates; the agent's search replaces
	// either while it is active
	const contacts = computed(
		() =>
			searchedContacts.value ??
			(boundContact.value
				? [
						boundContact.value,
					]
				: candidates.value),
	);
	const isLoading = computed(
		() => isLoadingCandidates.value || isSearching.value,
	);

	const isLinkedContactUnavailable = computed(
		() => hasBoundContactFailed.value && !isSearchActive.value,
	);

	// whether the chat has a Bound contact; without one, a lone candidate shown
	// is an unverified one, which the backend does not bind itself
	const hasBoundContact = computed(() => Boolean(boundContact.value));

	// as for a call: a hidden contact is neither shown nor searched for
	const isContactHidden = computed(() =>
		Boolean(
			systemSettingsStore.settings[EngineSystemSettingName.WbtHideContact],
		),
	);

	const showResult = ({
		bound = null,
		found = [],
	}: {
		bound?: WebitelContactsContact | null;
		found?: WebitelContactsContact[];
	} = {}) => {
		resetSearch();
		boundContact.value = bound;
		candidates.value = found;
		hasBoundContactFailed.value = false;
		isLoadingCandidates.value = false;
	};

	const reloadContact = createContactReloader((contact) => {
		if (boundContact.value?.id === contact.id) boundContact.value = contact;
		candidates.value = replaceContact(candidates.value, contact);
		if (searchedContacts.value)
			searchedContacts.value = replaceContact(searchedContacts.value, contact);
	});

	let lastRequestId = 0;

	const loadCandidates = async () => {
		const requestId = ++lastRequestId;
		const isStale = () => requestId !== lastRequestId;

		if (isContactHidden.value) return showResult();

		resetSearch();
		boundContact.value = null;
		candidates.value = [];
		hasBoundContactFailed.value = false;
		isLoadingCandidates.value = true;

		let boundContactId: string | undefined;
		try {
			const { candidateIds, boundContactId: loadedBoundId } =
				await loadChatContactCandidates(toValue(threadId));
			boundContactId = loadedBoundId;
			if (loadedBoundId) {
				const bound: WebitelContactsContact = await ContactsAPI.get({
					itemId: loadedBoundId,
				});
				if (!isStale())
					showResult({
						bound,
					});
				return;
			}
			const found = candidateIds.length
				? await loadCandidateContacts(candidateIds)
				: [];
			if (!isStale())
				showResult({
					found,
				});
		} catch {
			// api-services notifies the agent; a bound contact that failed to load
			// is not the Unknown contact
			if (isStale()) return;
			showResult();
			if (boundContactId) hasBoundContactFailed.value = true;
		}
	};

	// the threads with a SELECT in flight: a second press is ignored
	const selectingThreadIds = new Set<string>();

	// the newest binding sent, per thread: only its answer is shown
	let lastBindingId = 0;
	const newestBindingIds = new Map<string, number>();

	/**
	 * Binds the contact the agent chose: a candidate, a contact they searched
	 * for, or one created in the panel. Shown at once as the chat's contact,
	 * unless a newer binding was sent for the thread meanwhile.
	 */
	const bindContact = async (
		boundThreadId: string,
		contact: WebitelContactsContact,
		source: CrmContactSource,
	) => {
		if (!contact.id) return;
		const bindingId = ++lastBindingId;
		newestBindingIds.set(boundThreadId, bindingId);
		// a load started meanwhile (another chat opened) owns the result
		const requestId = lastRequestId;

		try {
			await bindChatContact(boundThreadId, contact.id, source);
			if (
				requestId === lastRequestId &&
				newestBindingIds.get(boundThreadId) === bindingId
			)
				showResult({
					bound: contact,
				});
		} catch {
			// api-services notifies the agent; the list stays to try again
		} finally {
			if (newestBindingIds.get(boundThreadId) === bindingId)
				newestBindingIds.delete(boundThreadId);
		}
	};

	const selectContact = async (contact: WebitelContactsContact) => {
		const currentThreadId = toValue(threadId);
		if (selectingThreadIds.has(currentThreadId)) return;
		selectingThreadIds.add(currentThreadId);
		try {
			await bindContact(
				currentThreadId,
				contact,
				isSearchActive.value
					? CrmContactSource.CrmContactSourceSearched
					: CrmContactSource.CrmContactSourceSelected,
			);
		} finally {
			selectingThreadIds.delete(currentThreadId);
		}
	};

	/**
	 * A contact created in the panel is bound at once, even while a SELECT is
	 * still binding: being sent later, it is the binding shown, so it replaces
	 * the selected one, and a SELECT that hangs does not hold it up.
	 */
	const bindCreatedContact = (contact: WebitelContactsContact) =>
		bindContact(
			toValue(threadId),
			contact,
			CrmContactSource.CrmContactSourceCreated,
		);

	watch(
		[
			() => toValue(threadId),
			isContactHidden,
		],
		loadCandidates,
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
		hasBoundContact,
		selectContact,
		bindCreatedContact,
		reloadContact,
		search,
	};
}
