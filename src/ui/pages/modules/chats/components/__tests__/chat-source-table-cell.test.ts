import { mount } from '@vue/test-utils';
import { ComponentSize } from '@webitel/ui-sdk/enums';
import { describe, expect, it } from 'vitest';

import { ChatChannelType } from '../../../../../../features/chats/enums/ChatChannelType.enum';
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

const mountCell = (props: { type?: ChatChannelType; name?: string }) =>
	mount(ChatSourceTableCell, {
		props,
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

	it('shows the name alone for a type with no logo', () => {
		const wrapper = mountCell({
			type: ChatChannelType.ThreadChannelTypeUnspecified,
			name: 'Support bot',
		});

		expect(iconOf(wrapper).exists()).toBe(false);
		expect(wrapper.text()).toBe('Support bot');
	});

	it('shows the name alone when the type is unknown', () => {
		const wrapper = mountCell({
			name: 'Support bot',
		});

		expect(iconOf(wrapper).exists()).toBe(false);
		expect(wrapper.text()).toBe('Support bot');
	});
});
