import {
	ContactsAPI,
	type ContactsSearchMode,
} from '@webitel/api-services/api';
import type { WebitelContactsContact } from '@webitel/api-services/gen/models';
import { computed, ref } from 'vue';

import { CONTACT_FIELDS } from '../constants/contactFields';

type SearchMode = (typeof ContactsSearchMode)[keyof typeof ContactsSearchMode];

/**
 * @author Oleksandr Palonnyi
 * 100 is enough, as in cc-workspaces (WTEL-7906); the same cap identification by number uses
 * [WS-76](https://webitel.atlassian.net/browse/WS-76)
 */
const FOUND_CONTACTS_MAX_COUNT = 100;

/**
 * The agent's own search of contacts in the right panel, for a call or a chat.
 * Its result replaces the identified contacts while it is active; the owner
 * reads `searchedContacts` over them and ends the search with `resetSearch`
 * when a new identification result comes in.
 */
export function useContactSearch() {
	/**
	 * @author Oleksandr Palonnyi
	 * null until the agent searches; an empty list is a search that found nothing
	 * [WS-76](https://webitel.atlassian.net/browse/WS-76)
	 */
	const searchedContacts = ref<WebitelContactsContact[] | null>(null);
	const isSearching = ref(false);

	const isSearchActive = computed(() => searchedContacts.value !== null);

	let lastSearchRequestId = 0;

	const resetSearch = () => {
		lastSearchRequestId += 1;
		searchedContacts.value = null;
		isSearching.value = false;
	};

	/**
	 * @author Oleksandr Palonnyi
	 * a search only shows contacts and links nothing, the agent links one with SELECT; an empty query is no search
	 * [WS-76](https://webitel.atlassian.net/browse/WS-76)
	 */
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
			// TECH-DEBT(TD-15): inline request, not in `scripts/`
			const {
				items,
			}: {
				items: WebitelContactsContact[];
			} = await ContactsAPI.getList({
				[searchMode]: trimmedQuery,
				size: FOUND_CONTACTS_MAX_COUNT,
				// shown from the search's answer, as the identified contacts are
				fields: CONTACT_FIELDS,
			});
			const foundContacts = items.filter(({ id }) => Boolean(id));
			if (!isStale()) searchedContacts.value = foundContacts;
		} catch {
			/**
			 * @author Oleksandr Palonnyi
			 * a failed search is not "nothing found": it ends the search, so the panel goes back to the identified contacts, and api-services notifies the agent
			 * [WS-76](https://webitel.atlassian.net/browse/WS-76)
			 */
			if (!isStale()) resetSearch();
		} finally {
			if (!isStale()) isSearching.value = false;
		}
	};

	return {
		searchedContacts,
		isSearching,
		isSearchActive,
		resetSearch,
		search,
	};
}
