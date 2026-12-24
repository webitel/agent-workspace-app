import { describe, expect, it } from 'vitest';

import { ChatChannelType } from '../../enums/ChatChannelType.enum';
import { toChatChannelIcon } from '../toChatChannelIcon';

describe('toChatChannelIcon', () => {
	it("gives the channel's logo", () => {
		expect(
			toChatChannelIcon(ChatChannelType.ThreadChannelTypeTelegramBot),
		).toBe('telegram-bot');
	});

	it('gives the chat icon for a type with no logo', () => {
		expect(
			toChatChannelIcon(ChatChannelType.ThreadChannelTypeUnspecified),
		).toBe('chat');
	});

	it('gives the chat icon when the type is unknown', () => {
		expect(toChatChannelIcon(undefined)).toBe('chat');
	});
});
