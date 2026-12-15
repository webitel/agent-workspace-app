import { mount } from '@vue/test-utils';
import { WtIntersectionObserver } from '@webitel/ui-sdk/components';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';

import { ChatListTab } from '../../../enums/ChatListTab.enum';

const chatListStore = reactive({
	currentTab: ChatListTab.Active as ChatListTab,
	currentTasks: [] as {
		id: number;
	}[],
	threadIds: [] as string[],
	hasMore: false,
	isLoadingMore: false,
	loadMore: vi.fn(),
});
vi.mock('../../../store/chat-list', () => ({
	useChatListStore: () => chatListStore,
}));

import ChatPreview from '../../chat-preview/chat-preview.vue';
import ChatListItems from '../chat-list-items.vue';

const mountItems = () =>
	mount(ChatListItems, {
		global: {
			stubs: {
				ChatPreview: true,
				WtLoader: true,
			},
		},
	});

const findObserver = (wrapper: ReturnType<typeof mountItems>) =>
	wrapper.findComponent(WtIntersectionObserver);

describe('chat-list-items', () => {
	beforeEach(() => {
		chatListStore.currentTab = ChatListTab.Active;
		chatListStore.currentTasks = [];
		chatListStore.threadIds = [];
		chatListStore.hasMore = false;
		chatListStore.isLoadingMore = false;
		chatListStore.loadMore.mockClear();
	});

	it('shows a row for each chat of the tab', () => {
		chatListStore.currentTasks = [
			{
				id: 1,
			},
			{
				id: 2,
			},
		];

		const previews = mountItems().findAllComponents(ChatPreview);

		expect(previews.map((preview) => preview.props('task'))).toEqual([
			{
				id: 1,
			},
			{
				id: 2,
			},
		]);
	});

	it('loads more as the end of the Active tab comes into view', () => {
		const wrapper = mountItems();

		findObserver(wrapper).vm.$emit('next');

		expect(chatListStore.loadMore).toHaveBeenCalled();
	});

	it('asks for more while there is more and none is loading', () => {
		chatListStore.hasMore = true;

		const observer = findObserver(mountItems());

		expect(observer.props('canLoadMore')).toBe(true);
		expect(observer.props('loading')).toBe(false);
	});

	it('asks for no more while the next page is loading', () => {
		chatListStore.hasMore = true;
		chatListStore.isLoadingMore = true;

		const observer = findObserver(mountItems());

		expect(observer.props('canLoadMore')).toBe(false);
		expect(observer.props('loading')).toBe(true);
	});

	it('asks for no more after the last page', () => {
		expect(findObserver(mountItems()).props('canLoadMore')).toBe(false);
	});

	// the Snoozed tab is every snoozed chat at once, it has no pages
	it('loads no pages on the Snoozed tab', () => {
		chatListStore.currentTab = ChatListTab.Snoozed;

		expect(findObserver(mountItems()).exists()).toBe(false);
	});

	// it reports only changes of visibility, so a page that left the end in view
	// would ask no more
	it('watches the end of the list anew for each loaded page', async () => {
		const wrapper = mountItems();
		const before = findObserver(wrapper).vm;

		chatListStore.threadIds = [
			't1',
			't2',
		];
		await nextTick();

		expect(findObserver(wrapper).vm).not.toBe(before);
	});
});
