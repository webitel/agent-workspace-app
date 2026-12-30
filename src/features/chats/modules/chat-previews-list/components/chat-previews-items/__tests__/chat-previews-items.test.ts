import { mount } from '@vue/test-utils';
import { WtIntersectionObserver } from '@webitel/ui-sdk/components';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';

import { ChatPreviewsListTab } from '../../../enums/ChatPreviewsListTab.enum';

const chatPreviewsListStore = reactive({
	currentTab: ChatPreviewsListTab.Active as ChatPreviewsListTab,
	currentThreadIds: [] as string[],
	loadedPageCount: 0,
	hasMore: false,
	isLoadingMore: false,
	error: null as unknown,
	loadMore: vi.fn(),
});
vi.mock('../../../store/chat-previews-list', () => ({
	useChatPreviewsListStore: () => chatPreviewsListStore,
}));

import ChatPreview from '../../../modules/previews/components/chat-preview/chat-preview.vue';
import ChatPreviewsItems from '../chat-previews-items.vue';

const mountItems = () =>
	mount(ChatPreviewsItems, {
		global: {
			stubs: {
				ChatPreview: true,
				WtLoader: true,
			},
		},
	});

const findObserver = (wrapper: ReturnType<typeof mountItems>) =>
	wrapper.findComponent(WtIntersectionObserver);

describe('chat-previews-items', () => {
	beforeEach(() => {
		chatPreviewsListStore.currentTab = ChatPreviewsListTab.Active;
		chatPreviewsListStore.currentThreadIds = [];
		chatPreviewsListStore.loadedPageCount = 0;
		chatPreviewsListStore.hasMore = false;
		chatPreviewsListStore.isLoadingMore = false;
		chatPreviewsListStore.error = null;
		chatPreviewsListStore.loadMore.mockClear();
	});

	it('shows an item for each chat of the tab', () => {
		chatPreviewsListStore.currentThreadIds = [
			't1',
			't2',
		];

		const previews = mountItems().findAllComponents(ChatPreview);

		expect(previews.map((preview) => preview.props('threadId'))).toEqual([
			't1',
			't2',
		]);
	});

	it('loads more as the end of the Active tab comes into view', () => {
		const wrapper = mountItems();

		findObserver(wrapper).vm.$emit('next');

		expect(chatPreviewsListStore.loadMore).toHaveBeenCalled();
	});

	it('asks for more while there is more and none is loading', () => {
		chatPreviewsListStore.hasMore = true;

		const observer = findObserver(mountItems());

		expect(observer.props('canLoadMore')).toBe(true);
		expect(observer.props('loading')).toBe(false);
	});

	it('asks for no more while the next page is loading', () => {
		chatPreviewsListStore.hasMore = true;
		chatPreviewsListStore.isLoadingMore = true;

		const observer = findObserver(mountItems());

		expect(observer.props('canLoadMore')).toBe(false);
		expect(observer.props('loading')).toBe(true);
	});

	// the end of the list stays in view, so it would ask again at once
	it('asks for no more after a failed page', async () => {
		chatPreviewsListStore.hasMore = true;
		const observer = findObserver(mountItems());
		expect(observer.props('canLoadMore')).toBe(true);

		chatPreviewsListStore.error = new Error('offline');
		await nextTick();

		expect(observer.props('canLoadMore')).toBe(false);
	});

	it('asks for no more after the last page', () => {
		expect(findObserver(mountItems()).props('canLoadMore')).toBe(false);
	});

	// the Snoozed tab is every snoozed chat at once, it has no pages
	it('loads no pages on the Snoozed tab', () => {
		chatPreviewsListStore.currentTab = ChatPreviewsListTab.Snoozed;

		expect(findObserver(mountItems()).exists()).toBe(false);
	});

	// it reports only changes of visibility, so a page that left the end in view
	// would ask no more
	it('watches the end of the list anew for each loaded page', async () => {
		const wrapper = mountItems();
		const before = findObserver(wrapper).vm.$.uid;

		chatPreviewsListStore.loadedPageCount = 1;
		await nextTick();

		expect(findObserver(wrapper).vm.$.uid).not.toBe(before);
	});
});
