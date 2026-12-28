import { mount } from '@vue/test-utils';
import { ComponentSize } from '@webitel/ui-sdk/enums';
import { describe, expect, it } from 'vitest';

import { ChatChannelType } from '../../../../../../features/chats/enums/ChatChannelType.enum';
import type { ChatSource } from '../../../../../../features/chats/types/ChatSource.types';
import ChatSourceTableCell from '../chat-source-table-cell.vue';

const stubs = {
	'wt-icon': {
		name: 'WtIcon',
		props: [
			'icon',
			'size',
		],
		template: '<i class="icon" />',
	},
};

const mountCell = (source?: ChatSource) =>
	mount(ChatSourceTableCell, {
		props: {
			source,
		},
		global: {
			stubs,
		},
	});

const iconOf = (wrapper: ReturnType<typeof mountCell>) =>
	wrapper.findComponent({
		name: 'WtIcon',
	});

describe('chat-source-table-cell', () => {
	it("shows the channel's logo and the gate's name", () => {
		const wrapper = mountCell({
			type: ChatChannelType.ThreadChannelTypeTelegramBot,
			name: 'Support bot',
		});

		expect(iconOf(wrapper).props()).toEqual({
			icon: 'telegram-bot',
			size: ComponentSize.SM,
		});
		expect(wrapper.text()).toBe('Support bot');
	});

	it.each([
		ChatChannelType.ThreadChannelTypeUnspecified,
		undefined,
	])('shows the generic chat icon for a type with no logo (%s)', (type) => {
		const wrapper = mountCell({
			type,
			name: 'Support bot',
		});

		expect(iconOf(wrapper).props('icon')).toBe('chat');
		expect(wrapper.text()).toBe('Support bot');
	});

	it('names a channel "Chat" when its name did not come', () => {
		const wrapper = mountCell({});

		expect(iconOf(wrapper).props('icon')).toBe('chat');
		expect(wrapper.text()).toBe('objects.chat.chat');
	});

	it('is empty for a chat with no channel', () => {
		const wrapper = mountCell();

		expect(iconOf(wrapper).exists()).toBe(false);
		expect(wrapper.text()).toBe('');
	});
});
