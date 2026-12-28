import { describe, expect, it } from 'vitest';

import { toChatHeader } from '../toChatHeader';

const client = (overrides = {}) => ({
	name: 'Ira Kuhar',
	username: 'irakuhar',
	sub: '592951161',
	type: 'telegram',
	phone: '+380501112233',
	...overrides,
});

describe('toChatHeader', () => {
	// WS-239: the client's id in the messenger is not their username
	it('shows the messenger username and the queue', () => {
		expect(
			toChatHeader({
				client: client(),
				queueName: 'Support',
			}),
		).toEqual({
			name: 'irakuhar',
			queueName: 'Support',
		});
	});

	it('falls back to the name when the username only repeats the client’s id', () => {
		expect(
			toChatHeader({
				client: client({
					username: '592951161',
				}),
			}).name,
		).toBe('Ira Kuhar');
	});

	it('falls back to the name when the channel’s username is not for people', () => {
		expect(
			toChatHeader({
				client: client({
					type: 'whatsapp',
					username: '380501112233',
				}),
			}).name,
		).toBe('Ira Kuhar');
	});

	it('falls back to the phone when there is neither a username nor a name', () => {
		expect(
			toChatHeader({
				client: client({
					username: '',
					name: '',
				}),
			}).name,
		).toBe('+380501112233');
	});

	it('has no name until the client is known', () => {
		expect(toChatHeader({})).toEqual({
			name: undefined,
			queueName: undefined,
		});
	});
});
