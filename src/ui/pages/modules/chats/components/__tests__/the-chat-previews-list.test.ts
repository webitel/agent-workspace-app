import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';

const chatPreviewsListStore = reactive({
	currentTasks: [] as {
		id: number;
	}[],
});
const chatPreviewsStore = reactive({
	hasUnreadData: false,
});
vi.mock(
	'../../../../../../features/chats/modules/chat-previews-list/store/chat-previews-list',
	() => ({
		useChatPreviewsListStore: () => chatPreviewsListStore,
	}),
);

vi.mock(
	'../../../../../../features/chats/modules/chat-previews-list/modules/previews/store/chat-previews',
	() => ({
		useChatPreviewsStore: () => chatPreviewsStore,
	}),
);

vi.mock(
	'../../../../../../features/chats/modules/chat-previews-list/modules/previews/components/chat-preview/chat-preview.vue',
	() => ({
		default: {
			name: 'ChatPreview',
			template: '<div class="chat-preview-stub" />',
		},
	}),
);
vi.mock(
	'../../../../../../features/chats/modules/chat-previews-list/components/chat-previews-tabs/chat-previews-tabs.vue',
	() => ({
		default: {
			name: 'ChatPreviewsTabs',
			template: '<div class="chat-previews-tabs-stub" />',
		},
	}),
);
vi.mock(
	'../../../../../../features/chats/modules/chat-previews-list/components/chat-previews-search/chat-previews-search.vue',
	() => ({
		default: {
			name: 'ChatPreviewsSearch',
			template: '<div class="chat-previews-search-stub" />',
		},
	}),
);
vi.mock(
	'../../../../../../features/chats/modules/chat-previews-list/components/chat-unread-filter/chat-unread-filter.vue',
	() => ({
		default: {
			name: 'ChatUnreadFilter',
			template: '<div class="chat-unread-filter-stub" />',
		},
	}),
);

import TheChatPreviewsList from '../the-chat-previews-list.vue';

const mountList = () =>
	mount(TheChatPreviewsList, {
		global: {
			stubs: {
				WtDivider: true,
			},
		},
	});

describe('the-chat-previews-list', () => {
	beforeEach(() => {
		chatPreviewsListStore.currentTasks = [];
		chatPreviewsStore.hasUnreadData = false;
	});

	it('has the search', () => {
		expect(mountList().find('.chat-previews-search-stub').exists()).toBe(true);
	});

	it('renders a row for every chat', () => {
		chatPreviewsListStore.currentTasks = [
			{
				id: 1,
			},
			{
				id: 2,
			},
		];

		const wrapper = mountList();

		expect(wrapper.findAll('.chat-preview-stub')).toHaveLength(2);
	});

	it('shows the tabs whatever the unread data', () => {
		const wrapper = mountList();

		expect(wrapper.find('.chat-previews-tabs-stub').exists()).toBe(true);
	});

	// the unread data is not there yet, and a control with nothing behind it would
	// read as a broken feature
	it('has no unread filter while it is unavailable', () => {
		const wrapper = mountList();

		expect(wrapper.find('.chat-unread-filter-stub').exists()).toBe(false);
	});

	it('shows the unread filter once it is available', () => {
		chatPreviewsStore.hasUnreadData = true;

		const wrapper = mountList();

		expect(wrapper.find('.chat-unread-filter-stub').exists()).toBe(true);
	});
});
