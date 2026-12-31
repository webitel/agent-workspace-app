import { mount } from '@vue/test-utils';
import { WtIcon } from '@webitel/ui-sdk/components';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';

const chatActiveStore = reactive({
	onlyUnread: false,
});
vi.mock('../../../modules/tabs/store/chat-active', () => ({
	useChatActiveStore: () => chatActiveStore,
}));

const chatPreviewsListStore = {
	toggleOnlyUnread: vi.fn(),
};
vi.mock('../../../store/chat-previews-list', () => ({
	useChatPreviewsListStore: () => chatPreviewsListStore,
}));

import ChatUnreadFilter from '../chat-unread-filter.vue';

const mountFilter = () => mount(ChatUnreadFilter);

describe('chat-unread-filter', () => {
	beforeEach(() => {
		chatActiveStore.onlyUnread = false;
		chatPreviewsListStore.toggleOnlyUnread.mockClear();
	});

	it('shows when the filter is turned on', async () => {
		const wrapper = mountFilter();
		const icon = wrapper.findComponent(WtIcon);

		expect(wrapper.attributes('aria-pressed')).toBe('false');
		expect(icon.props('icon')).toBe('chat');
		expect(icon.props('color')).toBe('default');

		chatActiveStore.onlyUnread = true;
		await nextTick();

		expect(wrapper.attributes('aria-pressed')).toBe('true');
		expect(icon.props('icon')).toBe('chat--filled');
		expect(icon.props('color')).toBe('active');
	});

	// through the list, since on the Snoozed tab it also hands over to Active
	it('toggles the filter through the chat list on click', async () => {
		const wrapper = mountFilter();

		await wrapper.trigger('click');

		expect(chatPreviewsListStore.toggleOnlyUnread).toHaveBeenCalledOnce();
	});

	it('is named for what it does', () => {
		const wrapper = mountFilter();

		expect(wrapper.attributes('title')).toBe('ui.chatPreview.onlyUnread');
	});
});
