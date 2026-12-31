import { describe, expect, it } from 'vitest';

import { ChatChannelType } from '../../enums/ChatChannelType.enum';
import { toChatChannelType } from '../toChatChannelType';

describe('toChatChannelType', () => {
	it('takes the enum the REST thread sends', () => {
		expect(toChatChannelType('THREAD_CHANNEL_TYPE_WHATSAPP')).toBe(
			ChatChannelType.ThreadChannelTypeWhatsapp,
		);
	});

	it('takes the short form the backend names the types with', () => {
		expect(toChatChannelType('whatsapp')).toBe(
			ChatChannelType.ThreadChannelTypeWhatsapp,
		);
		expect(toChatChannelType('viber_bm')).toBe(
			ChatChannelType.ThreadChannelTypeViberBm,
		);
	});

	it('leaves an unknown or missing type absent', () => {
		expect(toChatChannelType('carrier_pigeon')).toBeUndefined();
		expect(toChatChannelType('')).toBeUndefined();
		expect(toChatChannelType(undefined)).toBeUndefined();
	});
});
