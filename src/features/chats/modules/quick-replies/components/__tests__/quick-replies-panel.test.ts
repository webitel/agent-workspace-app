// biome-ignore-all lint/suspicious/noTemplateCurlyInString: `${name}` is the quick replies' placeholder syntax, written literally on purpose
import { flushPromises, mount } from '@vue/test-utils';
import { WtEmpty } from '@webitel/ui-sdk/components';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computed } from 'vue';

const getListMock = vi.fn();
vi.mock('../../api/quickRepliesApiModule', () => ({
	quickRepliesApiModule: {
		getList: (...args: unknown[]) => getListMock(...args),
	},
}));

vi.mock('../../../../../../app/composables/useThemedImage', () => ({
	useThemedImage: ({ light }: { light: string }) => computed(() => light),
}));

import QuickRepliesPanel from '../quick-replies-panel.vue';

const replies = [
	{
		id: 1,
		name: 'Дякуємо',
		text: 'Дякуємо за ваше звернення!',
	},
	{
		id: 2,
		name: 'Погодні умови',
		text: 'Через погіршення погодних умов… ${agent_name}',
	},
];

const mountPanel = (search = '') =>
	mount(QuickRepliesPanel, {
		props: {
			search,
		},
		global: {
			stubs: {
				WtIcon: true,
				WtIconBtn: {
					emits: [
						'click',
					],
					template: '<button @click="$emit(\'click\')" />',
				},
			},
		},
	});

/** Lets the first page land and the held loader give way to it. */
const settle = async () => {
	await flushPromises();
	await vi.advanceTimersByTimeAsync(500);
};

const key = (wrapper: ReturnType<typeof mountPanel>, keyName: string) => {
	const event = new KeyboardEvent('keydown', {
		key: keyName,
		cancelable: true,
	});
	wrapper.vm.handleKeydown(event);
	return event;
};

describe('quick-replies-panel', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		// jsdom lays nothing out, so it has no scrolling into view
		Element.prototype.scrollIntoView = vi.fn();
		getListMock.mockReset();
		getListMock.mockResolvedValue({
			items: replies,
			next: false,
		});
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('holds its loader a moment after the replies arrive', async () => {
		const wrapper = mountPanel();
		await flushPromises();

		expect(wrapper.find('.quick-replies-panel__loader').exists()).toBe(true);
		expect(wrapper.findAll('.quick-replies-panel__item')).toHaveLength(0);

		await settle();

		expect(wrapper.find('.quick-replies-panel__loader').exists()).toBe(false);
		expect(wrapper.findAll('.quick-replies-panel__item')).toHaveLength(2);
	});

	it('ignores the arrows while its loader is held', async () => {
		const wrapper = mountPanel();
		await flushPromises();

		key(wrapper, 'ArrowDown');
		await settle();

		expect(
			wrapper.find('.quick-replies-panel__item--highlighted').exists(),
		).toBe(false);
	});

	it('lists each reply by its name and raw text', async () => {
		const wrapper = mountPanel();
		await settle();

		const items = wrapper.findAll('.quick-replies-panel__item');
		expect(items).toHaveLength(2);
		expect(items[1].text()).toContain('Погодні умови');
		expect(items[1].text()).toContain('${agent_name}');
	});

	it('picks a reply on click', async () => {
		const wrapper = mountPanel();
		await settle();

		await wrapper.findAll('.quick-replies-panel__item')[0].trigger('click');

		expect(wrapper.emitted('pick')).toEqual([
			[
				'Дякуємо за ваше звернення!',
			],
		]);
	});

	it('closes on the close button', async () => {
		const wrapper = mountPanel();
		await settle();

		await wrapper.find('.quick-replies-panel__close').trigger('click');

		expect(wrapper.emitted('close')).toHaveLength(1);
	});

	it('moves the highlight with the arrows and picks it with Enter', async () => {
		const wrapper = mountPanel();
		await settle();

		const down = key(wrapper, 'ArrowDown');
		key(wrapper, 'ArrowDown');
		key(wrapper, 'ArrowDown');
		key(wrapper, 'ArrowUp');
		await wrapper.vm.$nextTick();

		expect(down.defaultPrevented).toBe(true);
		expect(
			wrapper
				.findAll('.quick-replies-panel__item')[0]
				.classes('quick-replies-panel__item--highlighted'),
		).toBe(true);

		const enter = key(wrapper, 'Enter');
		expect(enter.defaultPrevented).toBe(true);
		expect(wrapper.emitted('pick')).toEqual([
			[
				'Дякуємо за ваше звернення!',
			],
		]);
	});

	it('leaves Enter alone while nothing is highlighted', async () => {
		const wrapper = mountPanel();
		await settle();

		const enter = key(wrapper, 'Enter');

		expect(enter.defaultPrevented).toBe(false);
		expect(wrapper.emitted('pick')).toBeUndefined();
	});

	it('closes on Escape', async () => {
		const wrapper = mountPanel();
		await settle();

		key(wrapper, 'Escape');

		expect(wrapper.emitted('close')).toHaveLength(1);
	});

	it('says there are no quick replies yet when there is no search', async () => {
		getListMock.mockResolvedValue({
			items: [],
			next: false,
		});
		const wrapper = mountPanel();
		await settle();

		expect(wrapper.findComponent(WtEmpty).props('text')).toBe(
			'objects.quickReplies.quickRepliesEmpty',
		);
	});

	it('says the search found nothing when there is one', async () => {
		getListMock.mockResolvedValue({
			items: [],
			next: false,
		});
		const wrapper = mountPanel('zzz');
		await settle();

		expect(wrapper.findComponent(WtEmpty).props('text')).toBe(
			'vocabulary.emptyResultSearch',
		);
	});
});
