import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

vi.mock('vue-i18n', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	useI18n: () => ({
		t: (key: string) => key,
	}),
}));

import CloseChatPopup from '../close-chat-popup.vue';

const stubs = {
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
	mount(CloseChatPopup, {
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

describe('close-chat-popup (WS-247)', () => {
	it('asks to confirm', () => {
		const wrapper = mountPopup();

		expect(wrapper.find('.popup-title').text()).toBe(
			'ui.pages.chats.closeChatPopup.closeChat',
		);
		expect(wrapper.find('.popup-main').text()).toBe(
			'ui.pages.chats.closeChatPopup.message',
		);
	});

	it('confirms on Close chat', async () => {
		const wrapper = mountPopup();

		await actionButton(
			wrapper,
			'ui.pages.chats.closeChatPopup.closeChat',
		).trigger('click');

		expect(wrapper.emitted('confirm')).toHaveLength(1);
		expect(wrapper.emitted('close')).toBeUndefined();
	});

	it('only closes on Cancel', async () => {
		const wrapper = mountPopup();

		await actionButton(wrapper, 'reusable.cancel').trigger('click');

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
