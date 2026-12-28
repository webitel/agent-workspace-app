import { describe, expect, it } from 'vitest';

import { ChatChannelType } from '../../enums/ChatChannelType.enum';
import { toChatSource } from '../toChatSource';

describe('toChatSource', () => {
	it("takes the channel's type and name", () => {
		expect(
			toChatSource({
				id: 'gate-1',
				name: 'Support bot',
				type: 'THREAD_CHANNEL_TYPE_TELEGRAM_BOT',
			}),
		).toEqual({
			name: 'Support bot',
			type: ChatChannelType.ThreadChannelTypeTelegramBot,
		});
	});

	// what the backend sends when its lookup of the gate or application failed
	it('is still a source when only the channel id came', () => {
		expect(
			toChatSource({
				id: 'app-1',
			}),
		).toEqual({
			name: undefined,
			type: undefined,
		});
		expect(
			toChatSource({
				id: 'app-1',
				name: '',
			})?.name,
		).toBeUndefined();
	});

	it.each([
		undefined,
		null,
	])('is absent when the thread has no channel (%s)', (channel) => {
		expect(toChatSource(channel)).toBeUndefined();
	});
});
