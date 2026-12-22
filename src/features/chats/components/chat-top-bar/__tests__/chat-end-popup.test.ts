import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

vi.mock('vue-i18n', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	useI18n: () => ({
		t: (key: string) => key,
	}),
}));

import ChatEndPopup from '../chat-end-popup.vue';

const stubs = {
	'wt-icon': {
		props: [
			'icon',
		],
		template: '<i :class="icon" />',
	},
	'wt-popup': {
		emits: [
			'close',
		],
		template: `<div class="popup">
			<button class="popup-close" @click="$emit('close')" />
			<div class="popup-title"><slot name="title" /></div>
			<div class="popup-main"><slot name="main" /></div>
			<div class="popup-actions"><slot name="actions" /></div>
		</div>`,
	},
	'wt-button': {
		template: '<button><slot /></button>',
	},
};

const mountPopup = () =>
	mount(ChatEndPopup, {
		global: {
			stubs,
		},
	});

const actionButton = (wrapper: ReturnType<typeof mountPopup>, text: string) => {
	const button = wrapper
		.findAll('.popup-actions button')
		.find((item) => item.text() === text);
	if (!button) throw new Error(`no ${text} button`);
	return button;
};

describe('chat-end-popup (WS-247)', () => {
	it('asks to confirm, with a warning icon', () => {
		const wrapper = mountPopup();

		expect(wrapper.find('.popup-title').text()).toBe(
			'ui.pages.chats.endPopup.title',
		);
		expect(wrapper.find('.popup-main').text()).toBe(
			'ui.pages.chats.endPopup.message',
		);
		expect(wrapper.find('.popup-main .attention').exists()).toBe(true);
	});

	it('confirms on Yes', async () => {
		const wrapper = mountPopup();

		await actionButton(wrapper, 'vocabulary.yes').trigger('click');

		expect(wrapper.emitted('confirm')).toHaveLength(1);
		expect(wrapper.emitted('close')).toBeUndefined();
	});

	it('only closes on No', async () => {
		const wrapper = mountPopup();

		await actionButton(wrapper, 'vocabulary.no').trigger('click');

		expect(wrapper.emitted('close')).toHaveLength(1);
		expect(wrapper.emitted('confirm')).toBeUndefined();
	});

	it('only closes on the X', async () => {
		const wrapper = mountPopup();

		await wrapper.find('.popup-close').trigger('click');

		expect(wrapper.emitted('close')).toHaveLength(1);
		expect(wrapper.emitted('confirm')).toBeUndefined();
	});
});
