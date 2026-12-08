import { watchDebounced } from '@vueuse/core';
import type { EngineQuickReply } from '@webitel/api-services/gen/models';
import { useMinDurationLoader } from '@webitel/ui-sdk/composables';
import { type MaybeRefOrGetter, ref, shallowRef, toValue } from 'vue';

import { quickRepliesApiModule } from '../api/quickRepliesApiModule';

export const QUICK_REPLIES_SEARCH_DEBOUNCE = 300;

/**
 * The quick replies list for a search, paged on demand. Its first page loads at
 * once; a changed search reloads it after a pause in typing. Only the answer to
 * the newest search may land: typing outpaces the server, and an older answer
 * arriving late would show replies for text no longer in the field.
 *
 * The list opening is the one load with nothing to show yet. The server usually
 * answers within a frame or two, which flashes a loader for an instant, so its
 * loader is held for a moment longer, as the app's other popups do. A changed
 * search keeps the replies on screen until the new ones land.
 */
export function useQuickRepliesList(search: MaybeRefOrGetter<string>) {
	const items = shallowRef<EngineQuickReply[]>([]);
	const hasMore = ref(false);
	const isLoading = ref(false);
	const isLoadingMore = ref(false);
	// the search the shown items answer, not the one being typed
	const loadedSearch = ref('');
	const { isLoading: isOpening, runWithMinDuration } = useMinDurationLoader();

	let page = 1;
	let latestRequest = 0;

	async function loadFirstPage() {
		const request = ++latestRequest;
		const query = toValue(search);
		isLoading.value = true;
		isLoadingMore.value = false;
		try {
			const result = await quickRepliesApiModule.getList({
				page: 1,
				search: query,
			});
			if (request !== latestRequest) return;
			page = 1;
			items.value = result.items;
			hasMore.value = result.next;
			loadedSearch.value = query;
		} catch {
			// the API layer has told the agent; the list is left empty, not stale
			if (request !== latestRequest) return;
			items.value = [];
			hasMore.value = false;
			loadedSearch.value = query;
		} finally {
			if (request === latestRequest) isLoading.value = false;
		}
	}

	async function loadMore() {
		if (!hasMore.value || isLoading.value || isLoadingMore.value) return;
		const request = latestRequest;
		const nextPage = page + 1;
		isLoadingMore.value = true;
		try {
			const result = await quickRepliesApiModule.getList({
				page: nextPage,
				search: loadedSearch.value,
			});
			if (request !== latestRequest) return;
			page = nextPage;
			items.value = [
				...items.value,
				...result.items,
			];
			hasMore.value = result.next;
		} catch {
			// stop here: the end of the list stays in view and would ask again
			if (request !== latestRequest) return;
			hasMore.value = false;
		} finally {
			if (request === latestRequest) isLoadingMore.value = false;
		}
	}

	watchDebounced(() => toValue(search), loadFirstPage, {
		debounce: QUICK_REPLIES_SEARCH_DEBOUNCE,
	});
	void runWithMinDuration(loadFirstPage);

	return {
		items,
		hasMore,
		isLoading,
		/** the first page is loading, its loader held against flashing */
		isOpening,
		isLoadingMore,
		loadedSearch,
		loadMore,
	};
}
