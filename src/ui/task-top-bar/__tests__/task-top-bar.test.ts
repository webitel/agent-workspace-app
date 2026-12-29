import { mount } from '@vue/test-utils';
import { WtLoader } from '@webitel/ui-sdk/components';
import { describe, expect, it, vi } from 'vitest';

vi.mock('vue-i18n', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	useI18n: () => ({
		t: (key: string) => key,
	}),
}));

import TaskTopBar from '../task-top-bar.vue';

const mountBar = (props = {}, slots: Record<string, string> = {}) =>
	mount(TaskTopBar, {
		props,
		slots,
		global: {
			stubs: {
				'wt-avatar': {
					props: [
						'username',
					],
					template: '<i class="avatar">{{ username }}</i>',
				},
			},
		},
	});

describe('task-top-bar', () => {
	it('shows the name and the subtitle', () => {
		const wrapper = mountBar({
			name: 'client_username',
			subtitle: 'Support',
		});

		expect(wrapper.text()).toContain('client_username');
		expect(wrapper.text()).toContain('Support');
	});

	it('names the subtitle when a label is given, and leaves it bare otherwise', () => {
		const labelled = mountBar({
			name: 'Jane',
			subtitle: 'Support',
			subtitleLabel: 'Queue',
		});
		const bare = mountBar({
			name: 'Jane',
			subtitle: '***678',
		});

		expect(labelled.find('.task-top-bar__subtitle-label').text()).toBe(
			'Queue:',
		);
		expect(bare.find('.task-top-bar__subtitle-label').exists()).toBe(false);
		expect(bare.text()).toContain('***678');
	});

	it('names an unknown contact rather than leaving the name blank', () => {
		const wrapper = mountBar();

		expect(wrapper.text()).toContain('ui.reusable.unknownContact');
	});

	it('covers the identity with a loader only while it is loading', async () => {
		const wrapper = mountBar({
			isLoading: true,
		});
		expect(wrapper.findComponent(WtLoader).exists()).toBe(true);

		await wrapper.setProps({
			isLoading: false,
			name: 'Jane',
		});

		expect(wrapper.findComponent(WtLoader).exists()).toBe(false);
	});

	// an offer has to be answered in time, whoever it is from
	it('leaves the actions out of the loading identity', () => {
		const wrapper = mountBar(
			{
				isLoading: true,
			},
			{
				actions: '<b class="actions" />',
			},
		);

		const identity = wrapper.find('.task-top-bar__identity');
		expect(identity.findComponent(WtLoader).exists()).toBe(true);
		expect(wrapper.find('.actions').exists()).toBe(true);
		expect(identity.find('.actions').exists()).toBe(false);
	});

	it('renders no subtitle line when there is none', () => {
		expect(
			mountBar({
				name: 'Jane',
			})
				.find('.task-top-bar__subtitle')
				.exists(),
		).toBe(false);
	});

	it('leaves the timer and the actions to the channel that owns them', () => {
		const wrapper = mountBar(
			{
				name: 'Jane',
			},
			{
				leading: '<b class="leading" />',
				status: '<b class="status" />',
				actions: '<b class="actions" />',
			},
		);

		expect(wrapper.find('.leading').exists()).toBe(true);
		expect(wrapper.find('.status').exists()).toBe(true);
		expect(wrapper.find('.actions').exists()).toBe(true);
	});

	// the call bar has none (DES-711); the chat bar brings its own
	it('draws no avatar of its own', () => {
		expect(
			mountBar({
				name: 'Jane',
			})
				.find('.avatar')
				.exists(),
		).toBe(false);
	});

	it('sets what a channel brings beside the name on the name line', () => {
		const wrapper = mountBar(
			{
				name: 'Jane',
			},
			{
				'name-append': '<b class="copy" />',
			},
		);

		expect(wrapper.find('.task-top-bar__name-line .copy').exists()).toBe(true);
	});
});
