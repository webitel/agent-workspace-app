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
	loadThreadContactCandidates,
	setThreadCrmContact,
} from '../api/threadCrmContact';

/** the contacts of these ids, in this order: the backend's, verified first */
async function loadContactsInOrder(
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
 * The contact of a chat for the right panel (ADR-0037). The backend
 * identifies the client: the contact bound to the thread is shown, otherwise
 * the candidates it found, verified first, for the agent to SELECT one. The
 * agent may also search contacts, and a contact created in the panel is bound
 * the same way. Nothing is bound here unasked: the backend binds the only
 * verified candidate itself.
 */
export function useChatContact(threadId: MaybeRefOrGetter<string>) {
	const systemSettingsStore = useSystemSettingsStore();

	const identifiedContacts = ref<WebitelContactsContact[]>([]);
	const isIdentifying = ref(false);

	/** whether the identified contact is the one bound to the thread */
	const isBound = ref(false);

	/**
	 * The thread is bound to a contact that failed to load (no access,
	 * network). It is not "no contact": the panel must not offer the Unknown
	 * contact for it. api-services notifies the agent of the failure.
	 */
	const hasBoundContactFailed = ref(false);

	const { searchedContacts, isSearching, isSearchActive, resetSearch, search } =
		useContactSearch();

	// the agent's search replaces the identified contacts while it is active
	const contacts = computed(
		() => searchedContacts.value ?? identifiedContacts.value,
	);
	const isLoading = computed(() => isIdentifying.value || isSearching.value);

	const isLinkedContactUnavailable = computed(
		() => hasBoundContactFailed.value && !isSearchActive.value,
	);

	/**
	 * The lone contact shown is a candidate nobody bound (an unverified one,
	 * which the backend does not bind itself), so it is offered to SELECT.
	 */
	const isUnlinked = computed(() => !isBound.value);

	// as for a call: a hidden contact is neither shown nor searched for
	const isContactHidden = computed(() =>
		Boolean(
			systemSettingsStore.settings[EngineSystemSettingName.WbtHideContact],
		),
	);

	const showResult = (
		result: WebitelContactsContact[],
		{
			bound = false,
		}: {
			bound?: boolean;
		} = {},
	) => {
		resetSearch();
		identifiedContacts.value = result;
		isBound.value = bound;
		hasBoundContactFailed.value = false;
		isIdentifying.value = false;
	};

	const reloadContact = createContactReloader((contact) => {
		identifiedContacts.value = replaceContact(
			identifiedContacts.value,
			contact,
		);
		if (searchedContacts.value)
			searchedContacts.value = replaceContact(searchedContacts.value, contact);
	});

	let lastRequestId = 0;

	const identify = async () => {
		const requestId = ++lastRequestId;
		const isStale = () => requestId !== lastRequestId;

		if (isContactHidden.value) return showResult([]);

		resetSearch();
		identifiedContacts.value = [];
		isBound.value = false;
		hasBoundContactFailed.value = false;
		isIdentifying.value = true;

		let boundContactId: string | undefined;
		try {
			const { candidateIds, crmContactId } = await loadThreadContactCandidates(
				toValue(threadId),
			);
			boundContactId = crmContactId;
			if (crmContactId) {
				const boundContact: WebitelContactsContact = await ContactsAPI.get({
					itemId: crmContactId,
				});
				if (!isStale())
					showResult(
						[
							boundContact,
						],
						{
							bound: true,
						},
					);
				return;
			}
			const candidates = candidateIds.length
				? await loadContactsInOrder(candidateIds)
				: [];
			if (!isStale()) showResult(candidates);
		} catch {
			// api-services notifies the agent; a bound contact that failed to load
			// is not the Unknown contact
			if (isStale()) return;
			showResult([]);
			if (boundContactId) hasBoundContactFailed.value = true;
		}
	};

	// the binding in flight, per thread: SELECT ignores a second press, and a
	// created contact waits for it
	const bindings = new Map<string, Promise<void>>();

	/**
	 * Binds the contact the agent chose: a candidate, a contact they searched
	 * for, or one created in the panel. Shown at once as the chat's contact.
	 */
	const bindContact = async (
		boundThreadId: string,
		contact: WebitelContactsContact,
		source: CrmContactSource,
	) => {
		if (!contact.id) return;
		const contactId = contact.id;
		// an identification started meanwhile (another chat opened) owns the result
		const requestId = lastRequestId;

		const binding = (async () => {
			try {
				await setThreadCrmContact(boundThreadId, contactId, source);
				if (requestId === lastRequestId)
					showResult(
						[
							contact,
						],
						{
							bound: true,
						},
					);
			} catch {
				// api-services notifies the agent; the list stays to try again
			}
		})();
		bindings.set(boundThreadId, binding);

		try {
			await binding;
		} finally {
			if (bindings.get(boundThreadId) === binding)
				bindings.delete(boundThreadId);
		}
	};

	const selectContact = async (contact: WebitelContactsContact) => {
		const currentThreadId = toValue(threadId);
		if (bindings.has(currentThreadId)) return;
		await bindContact(
			currentThreadId,
			contact,
			isSearchActive.value
				? CrmContactSource.CrmContactSourceSearched
				: CrmContactSource.CrmContactSourceSelected,
		);
	};

	/**
	 * A contact created while a SELECT is still binding is bound once that
	 * answers, so it replaces the selected one rather than being dropped, as
	 * CREATE replaces a bound contact. Not if another chat was opened meanwhile.
	 */
	const bindCreatedContact = async (contact: WebitelContactsContact) => {
		const currentThreadId = toValue(threadId);
		await bindings.get(currentThreadId);
		if (toValue(threadId) !== currentThreadId) return;
		await bindContact(
			currentThreadId,
			contact,
			CrmContactSource.CrmContactSourceCreated,
		);
	};

	watch(
		[
			() => toValue(threadId),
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
		isUnlinked,
		selectContact,
		bindCreatedContact,
		reloadContact,
		search,
	};
}
