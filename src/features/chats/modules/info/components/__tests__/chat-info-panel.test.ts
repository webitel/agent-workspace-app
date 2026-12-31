import { mount } from '@vue/test-utils';
import { FormatDateMode, IconColor } from '@webitel/ui-sdk/enums';
import { formatDate } from '@webitel/ui-sdk/utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import CommunicationInfoFields from '../../../../../../ui/sidebar/components/communication-info/communication-info-fields.vue';
import CommunicationInfoHeader from '../../../../../../ui/sidebar/components/communication-info/communication-info-header.vue';
import { ChatChannelType } from '../../../../enums/ChatChannelType.enum';
import type { ChatInfoPanelContent } from '../../types/ChatInfoPanelContent.types';
import ChatInfoPanel from '../chat-info-panel.vue';

const ACCEPTED_AT = 1_700_000_020_000;

const buildContent = (
	overrides: Partial<ChatInfoPanelContent> = {},
): ChatInfoPanelContent => ({
	channelType: ChatChannelType.ThreadChannelTypeWhatsapp,
	channel: '+18005550192',
	from: '+12023417842',
	queueName: 'Support',
	acceptedAt: ACCEPTED_AT,
	...overrides,
});

// The header renders its slots for real, so the test sees what the chat puts
// there; the fields only get their props checked.
const HeaderStub = {
	name: 'CommunicationInfoHeader',
	props: [
		'icon',
		'color',
		'title',
	],
	template:
		'<div><p class="subtitle"><slot name="subtitle" /></p><p class="aside"><slot name="aside" /></p></div>',
};

const mountPanel = (content: ChatInfoPanelContent) =>
	mount(ChatInfoPanel, {
		props: {
			content,
		},
		global: {
			stubs: {
				CommunicationInfoHeader: HeaderStub,
				CommunicationInfoFields: true,
				WtDivider: true,
			},
		},
	});

describe('chat-info-panel', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(ACCEPTED_AT + 65_000);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("titles the chat with its messenger and draws the messenger's logo", () => {
		const wrapper = mountPanel(buildContent());

		expect(wrapper.findComponent(CommunicationInfoHeader).props()).toEqual({
			icon: 'messenger-whatsapp',
			color: IconColor.CHAT,
			title: 'WhatsApp objects.chat.chat',
		});
	});

	it('draws Viber BM with the Infobip logo and titles it as Viber (AC_06.03.02)', () => {
		const wrapper = mountPanel(
			buildContent({
				channelType: ChatChannelType.ThreadChannelTypeViberBm,
			}),
		);

		expect(wrapper.findComponent(CommunicationInfoHeader).props()).toEqual({
			icon: 'messenger-infobip',
			color: IconColor.CHAT,
			title: 'Viber objects.chat.chat',
		});
	});

	it('titles both Telegram gateways as Telegram', () => {
		const titleOf = (channelType: ChatChannelType) =>
			mountPanel(
				buildContent({
					channelType,
				}),
			)
				.findComponent(CommunicationInfoHeader)
				.props('title');

		expect(titleOf(ChatChannelType.ThreadChannelTypeTelegramBot)).toBe(
			'Telegram objects.chat.chat',
		);
		expect(titleOf(ChatChannelType.ThreadChannelTypeTelegramApp)).toBe(
			'Telegram objects.chat.chat',
		);
	});

	it('titles a chat of no messenger just as a chat', () => {
		const wrapper = mountPanel(
			buildContent({
				channelType: ChatChannelType.ThreadChannelTypeWidget,
			}),
		);

		expect(wrapper.findComponent(CommunicationInfoHeader).props()).toEqual({
			icon: 'messenger-web-chat',
			color: IconColor.CHAT,
			title: 'objects.chat.chat',
		});
	});

	it('draws the chat icon for a channel of no known type', () => {
		const wrapper = mountPanel(
			buildContent({
				channelType: undefined,
			}),
		);

		expect(wrapper.findComponent(CommunicationInfoHeader).props('icon')).toBe(
			'chat',
		);
	});

	it('puts the start date and time under the title and the timer on the right', () => {
		const wrapper = mountPanel(buildContent());

		expect(
			wrapper
				.findAll('.chat-info-panel__started > span')
				.map((line) => line.text()),
		).toEqual([
			`ui.reusable.started: ${formatDate(ACCEPTED_AT, FormatDateMode.DATE)}`,
			formatDate(ACCEPTED_AT, FormatDateMode.TIME_SEC),
		]);
		expect(wrapper.find('.aside').text()).toBe('00:01:05');
	});

	it('has no start and no timer while the chat is an offer', () => {
		const wrapper = mountPanel(
			buildContent({
				acceptedAt: undefined,
			}),
		);

		expect(wrapper.find('.subtitle').text()).toBe('');
		expect(wrapper.find('.aside').text()).toBe('');
	});

	it('shows Channel, From and Queue in this order', () => {
		const wrapper = mountPanel(buildContent());

		expect(
			wrapper.findComponent(CommunicationInfoFields).props('fields'),
		).toEqual([
			{
				key: 'channel',
				label: 'vocabulary.channel',
				value: '+18005550192',
			},
			{
				key: 'from',
				label: 'reusable.from',
				value: '+12023417842',
			},
			{
				key: 'queue',
				label: 'objects.queue.queue',
				value: 'Support',
			},
		]);
	});
});
