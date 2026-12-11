import { describe, expect, it } from 'vitest';

import { toReadableUsername } from '../toReadableUsername';

describe('toReadableUsername', () => {
	it("gives a Telegram client's @username", () => {
		expect(
			toReadableUsername({
				type: 'telegram_bot',
				username: 'emily_j',
				sub: '1707076147',
			}),
		).toBe('emily_j');
	});

	it("drops a Facebook client's username, which is their PSID", () => {
		expect(
			toReadableUsername({
				type: 'facebook',
				username: '24872913746',
			}),
		).toBeUndefined();
	});

	it("drops a WhatsApp client's username, which is their number", () => {
		expect(
			toReadableUsername({
				type: 'whatsapp',
				username: '12023417842',
			}),
		).toBeUndefined();
	});

	it('drops a username that only repeats the client id', () => {
		expect(
			toReadableUsername({
				type: 'telegram_bot',
				username: '1707076147',
				sub: '1707076147',
			}),
		).toBeUndefined();
	});

	it('keeps the username of a client whose type is unknown', () => {
		expect(
			toReadableUsername({
				username: 'emily_j',
			}),
		).toBe('emily_j');
	});

	it('has none without a client or a username', () => {
		expect(toReadableUsername(undefined)).toBeUndefined();
		expect(
			toReadableUsername({
				type: 'telegram_bot',
			}),
		).toBeUndefined();
	});
});
