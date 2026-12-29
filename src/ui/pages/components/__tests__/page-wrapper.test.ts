import { mount } from '@vue/test-utils';
import { WtLayout, WtTabs } from '@webitel/ui-sdk/components';
import { describe, expect, it, vi } from 'vitest';
import { h } from 'vue';

vi.mock('vue-router', () => ({
	useRoute: () => ({
		name: 'first',
	}),
	useRouter: () => ({
		push: vi.fn(),
	}),
}));

import PageWrapper from '../page-wrapper.vue';

const tabs = [
	{
		text: 'First',
		value: 'first',
		pathName: 'first',
	},
	{
		text: 'Second',
		value: 'second',
		pathName: 'second',
	},
];

/**
 * @author Oleksandr Palonnyi
 * WtTabs is an async component, its import resolving a moment after mounting.
 * WtLayout and WtTabs are registered app-wide by the ui-sdk plugin in main.ts.
 * [WS-127](https://webitel.atlassian.net/browse/WS-127) [NWS][FE] US_12.06. Дзвінки. Індикатори у вкладках
 */
const mountWrapper = async (slots: Record<string, () => unknown> = {}) => {
	const wrapper = mount(PageWrapper, {
		props: {
			tabs,
		},
		slots,
		global: {
			components: {
				WtLayout,
				WtTabs,
			},
		},
	});
	await vi.waitFor(() => expect(wrapper.find('.wt-tab').exists()).toBe(true));
	return wrapper;
};

const tabTexts = (wrapper: Awaited<ReturnType<typeof mountWrapper>>) =>
	wrapper.findAll('.wt-tab').map((tab) => tab.text());

describe('page-wrapper', () => {
	it('shows each tab with its own label when the page fills in no tab', async () => {
		const wrapper = await mountWrapper();

		expect(tabTexts(wrapper)).toEqual([
			'First',
			'Second',
		]);
	});

	it('shows what the page puts in a tab, and the label in the others', async () => {
		const wrapper = await mountWrapper({
			second: () => h('span', 'Second with a count'),
		});

		expect(tabTexts(wrapper)).toEqual([
			'First',
			'Second with a count',
		]);
	});
});
