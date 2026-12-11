import {
	ContactsAPI,
	type ContactsSearchMode,
} from '@webitel/api-services/api';
import {
	EngineSystemSettingName,
	type WebitelContactsContact,
} from '@webitel/api-services/gen/models';
import { WebitelImApiGatewayV1CrmContactSource as CrmContactSource } from '@webitel/api-services/gen-wire/models';
import { computed, type MaybeRefOrGetter, ref, toValue, watch } from 'vue';

import { CONTACT_FIELDS } from '../../../../calls/modules/contact/constants/contactFields';
import {
	createContactReloader,
	replaceContact,
} from '../../../../calls/modules/contact/scripts/createContactReloader';
import { useSystemSettingsStore } from '../../../../system-settings/store/systemSettings';
import {
	loadThreadContactCandidates,
	setThreadCrmContact,
} from '../api/threadCrmContact';

type SearchMode = (typeof ContactsSearchMode)[keyof typeof ContactsSearchMode];

// the same cap as a call's search
const FOUND_CONTACTS_MAX_COUNT = 100;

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

	// null until the agent searches; an empty list is a search that found nothing
	const searchedContacts = ref<WebitelContactsContact[] | null>(null);
	const isSearching = ref(false);

	const isSearchActive = computed(() => searchedContacts.value !== null);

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

	let lastSearchRequestId = 0;

	const resetSearch = () => {
		lastSearchRequestId += 1;
		searchedContacts.value = null;
		isSearching.value = false;
	};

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

	// the thread whose binding is in flight: a second SELECT waits for it
	const bindingThreadIds = new Set<string>();

	/**
	 * Binds the contact the agent chose: a candidate, a contact they searched
	 * for, or one created in the panel. Shown at once as the chat's contact.
	 */
	const bindContact = async (
		contact: WebitelContactsContact,
		source: CrmContactSource,
	) => {
		const currentThreadId = toValue(threadId);
		if (!contact.id || bindingThreadIds.has(currentThreadId)) return;
		bindingThreadIds.add(currentThreadId);
		// an identification started meanwhile (another chat opened) owns the result
		const requestId = lastRequestId;

		try {
			await setThreadCrmContact(currentThreadId, contact.id, source);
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
		} finally {
			bindingThreadIds.delete(currentThreadId);
		}
	};

	const selectContact = (contact: WebitelContactsContact) =>
		bindContact(
			contact,
			isSearchActive.value
				? CrmContactSource.CrmContactSourceSearched
				: CrmContactSource.CrmContactSourceSelected,
		);

	const bindCreatedContact = (contact: WebitelContactsContact) =>
		bindContact(contact, CrmContactSource.CrmContactSourceCreated);

	// a search only shows contacts and binds nothing; an empty query ends it (ADR-0035)
	const search = async ({
		query,
		searchMode,
	}: {
		query: string;
		searchMode: SearchMode;
	}): Promise<void> => {
		const trimmedQuery = query.trim();
		if (!trimmedQuery) {
			resetSearch();
			return;
		}

		const requestId = ++lastSearchRequestId;
		const isStale = () => requestId !== lastSearchRequestId;
		isSearching.value = true;

		try {
			const {
				items,
			}: {
				items: WebitelContactsContact[];
			} = await ContactsAPI.getList({
				[searchMode]: trimmedQuery,
				size: FOUND_CONTACTS_MAX_COUNT,
				fields: CONTACT_FIELDS,
			});
			const foundContacts = items.filter(({ id }) => Boolean(id));
			if (!isStale()) searchedContacts.value = foundContacts;
		} catch {
			// a failed search ends it; api-services notifies the agent
			if (!isStale()) resetSearch();
		} finally {
			if (!isStale()) isSearching.value = false;
		}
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
