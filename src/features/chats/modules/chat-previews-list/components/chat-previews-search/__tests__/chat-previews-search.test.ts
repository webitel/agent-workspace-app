import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';

const chatPreviewsListStore = reactive({
	query: '',
	setQuery: vi.fn(),
});
vi.mock('../../../store/chat-previews-list', () => ({
	useChatPreviewsListStore: () => chatPreviewsListStore,
}));

// the search bar is a heavy component of the ui-sdk; only its two events matter here
vi.mock('@webitel/ui-sdk/components', () => ({
	WtSearchBar: {
		name: 'WtSearchBar',
		props: [
			'value',
		],
		emits: [
			'input',
			'search',
		],
		template:
			'<input :value="value" @input="$emit(\'input\', $event.target.value)" @change="$emit(\'search\', $event.target.value)" />',
	},
}));

import ChatPreviewsSearch from '../chat-previews-search.vue';

const mountSearch = () => mount(ChatPreviewsSearch);

describe('chat-previews-search', () => {
	beforeEach(() => {
		chatPreviewsListStore.query = '';
		chatPreviewsListStore.setQuery.mockClear();
	});

	it('searches the list for what was typed once the search bar says so', async () => {
		const wrapper = mountSearch();
		const input = wrapper.find('input');

		await input.setValue('jane');
		await input.trigger('change');

		expect(chatPreviewsListStore.setQuery).toHaveBeenCalledWith('jane');
	});

	// typing alone would search on every key; the bar's own debounce is what ends it
	it('does not search while the text is only being typed', async () => {
		const wrapper = mountSearch();

		await wrapper.find('input').trigger('input');

		expect(chatPreviewsListStore.setQuery).not.toHaveBeenCalled();
	});

	it('starts from the query the list already holds', () => {
		chatPreviewsListStore.query = 'jane';

		expect(mountSearch().find('input').element.value).toBe('jane');
	});
});
