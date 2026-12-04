import { describe, expect, it } from 'vitest';

import {
	ChannelType,
	toChannelBrand,
	toChannelIcon,
	toChatChannelType,
} from '../chatChannel';

describe('toChatChannelType', () => {
	it('takes the enum the REST thread sends', () => {
		expect(toChatChannelType('THREAD_CHANNEL_TYPE_WHATSAPP')).toBe(
			ChannelType.ThreadChannelTypeWhatsapp,
		);
	});

	it('takes the short form the backend names the types with', () => {
		expect(toChatChannelType('whatsapp')).toBe(
			ChannelType.ThreadChannelTypeWhatsapp,
		);
		expect(toChatChannelType('viber_bm')).toBe(
			ChannelType.ThreadChannelTypeViberBm,
		);
	});

	it('leaves an unknown or missing type absent', () => {
		expect(toChatChannelType('carrier_pigeon')).toBeUndefined();
		expect(toChatChannelType('')).toBeUndefined();
		expect(toChatChannelType(undefined)).toBeUndefined();
	});
});

describe('toChannelIcon', () => {
	it('draws Viber BM with the Infobip logo (AC_06.03.02)', () => {
		expect(toChannelIcon(ChannelType.ThreadChannelTypeViberBm)).toBe(
			'messenger-infobip',
		);
	});

	it('gives a messenger its own logo', () => {
		expect(toChannelIcon(ChannelType.ThreadChannelTypeWhatsapp)).toBe(
			'messenger-whatsapp',
		);
		expect(toChannelIcon(ChannelType.ThreadChannelTypeWidget)).toBe(
			'messenger-web-chat',
		);
	});

	it('has no logo for an unspecified or missing type', () => {
		expect(
			toChannelIcon(ChannelType.ThreadChannelTypeUnspecified),
		).toBeUndefined();
		expect(toChannelIcon(undefined)).toBeUndefined();
	});
});

describe('toChannelBrand', () => {
	it('names the messenger, whichever of its gateways it is', () => {
		expect(toChannelBrand(ChannelType.ThreadChannelTypeTelegramBot)).toBe(
			'Telegram',
		);
		expect(toChannelBrand(ChannelType.ThreadChannelTypeTelegramApp)).toBe(
			'Telegram',
		);
		expect(toChannelBrand(ChannelType.ThreadChannelTypeViberBm)).toBe('Viber');
	});

	it('has no brand for a widget, a portal or a custom gateway', () => {
		expect(toChannelBrand(ChannelType.ThreadChannelTypeWidget)).toBeUndefined();
		expect(toChannelBrand(ChannelType.ThreadChannelTypePortal)).toBeUndefined();
		expect(toChannelBrand(ChannelType.ThreadChannelTypeCustom)).toBeUndefined();
	});
});
