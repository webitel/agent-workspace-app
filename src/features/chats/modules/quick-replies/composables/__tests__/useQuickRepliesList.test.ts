import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, ref } from 'vue';

const getListMock = vi.fn();
vi.mock('../../api/quickRepliesApiModule', () => ({
	quickRepliesApiModule: {
		getList: (...args: unknown[]) => getListMock(...args),
	},
}));

import {
	QUICK_REPLIES_SEARCH_DEBOUNCE,
	useQuickRepliesList,
} from '../useQuickRepliesList';

const reply = (id: number) => ({
	id,
	name: `Reply ${id}`,
	text: `Text ${id}`,
});

const deferred = <T>() => {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>((r) => {
		resolve = r;
	});
	return {
		promise,
		resolve,
	};
};

const setup = (initialSearch = '') => {
	const search = ref(initialSearch);
	const scope = effectScope();
	const list = scope.run(() => useQuickRepliesList(search)) as ReturnType<
		typeof useQuickRepliesList
	>;
	return {
		search,
		list,
		scope,
	};
};

describe('useQuickRepliesList', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		getListMock.mockReset();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('loads the first page at once', async () => {
		getListMock.mockResolvedValue({
			items: [
				reply(1),
			],
			next: true,
		});

		const { list } = setup();
		expect(list.isLoading.value).toBe(true);
		await flushPromises();

		expect(getListMock).toHaveBeenCalledWith({
			page: 1,
			search: '',
		});
		expect(list.items.value).toEqual([
			reply(1),
		]);
		expect(list.hasMore.value).toBe(true);
		expect(list.isLoading.value).toBe(false);
	});

	it('holds the opening loader a moment past the first answer', async () => {
		getListMock.mockResolvedValue({
			items: [
				reply(1),
			],
			next: false,
		});

		const { list } = setup();
		expect(list.isOpening.value).toBe(true);
		await flushPromises();
		expect(list.items.value).toHaveLength(1);
		expect(list.isOpening.value).toBe(true);

		await vi.advanceTimersByTimeAsync(500);
		expect(list.isOpening.value).toBe(false);
	});

	it('reloads the first page once typing pauses', async () => {
		getListMock.mockResolvedValue({
			items: [],
			next: false,
		});
		const { search, list } = setup();
		await flushPromises();
		getListMock.mockClear();

		search.value = 'д';
		search.value = 'дя';
		await vi.advanceTimersByTimeAsync(QUICK_REPLIES_SEARCH_DEBOUNCE - 1);
		expect(getListMock).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(1);
		await flushPromises();

		expect(getListMock).toHaveBeenCalledOnce();
		expect(getListMock).toHaveBeenCalledWith({
			page: 1,
			search: 'дя',
		});
		expect(list.loadedSearch.value).toBe('дя');
	});

	it('keeps only the answer to the newest search', async () => {
		const first = deferred<unknown>();
		const second = deferred<unknown>();
		getListMock
			.mockReturnValueOnce(first.promise)
			.mockReturnValueOnce(second.promise);
		const { search, list } = setup('a');

		search.value = 'ab';
		await vi.advanceTimersByTimeAsync(QUICK_REPLIES_SEARCH_DEBOUNCE);
		second.resolve({
			items: [
				reply(2),
			],
			next: false,
		});
		await flushPromises();
		first.resolve({
			items: [
				reply(1),
			],
			next: false,
		});
		await flushPromises();

		expect(list.items.value).toEqual([
			reply(2),
		]);
		expect(list.loadedSearch.value).toBe('ab');
	});

	it('appends the next page for the loaded search', async () => {
		getListMock
			.mockResolvedValueOnce({
				items: [
					reply(1),
				],
				next: true,
			})
			.mockResolvedValueOnce({
				items: [
					reply(2),
				],
				next: false,
			});
		const { list } = setup('x');
		await flushPromises();

		await list.loadMore();

		expect(getListMock).toHaveBeenLastCalledWith({
			page: 2,
			search: 'x',
		});
		expect(list.items.value).toEqual([
			reply(1),
			reply(2),
		]);
		expect(list.hasMore.value).toBe(false);
	});

	it('does not ask for more once the list is complete', async () => {
		getListMock.mockResolvedValue({
			items: [
				reply(1),
			],
			next: false,
		});
		const { list } = setup();
		await flushPromises();
		getListMock.mockClear();

		await list.loadMore();

		expect(getListMock).not.toHaveBeenCalled();
	});

	it('empties the list when the read fails', async () => {
		getListMock.mockRejectedValue(new Error('500'));
		const { list } = setup('x');
		await flushPromises();

		expect(list.items.value).toEqual([]);
		expect(list.hasMore.value).toBe(false);
		expect(list.isLoading.value).toBe(false);
		expect(list.loadedSearch.value).toBe('x');
	});

	it('stops paging when a next page fails', async () => {
		getListMock
			.mockResolvedValueOnce({
				items: [
					reply(1),
				],
				next: true,
			})
			.mockRejectedValueOnce(new Error('500'));
		const { list } = setup();
		await flushPromises();

		await list.loadMore();

		expect(list.items.value).toEqual([
			reply(1),
		]);
		expect(list.hasMore.value).toBe(false);
		expect(list.isLoadingMore.value).toBe(false);
	});
});
