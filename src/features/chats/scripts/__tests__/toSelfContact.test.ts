import { describe, expect, it } from 'vitest';

import { toSelfContact } from '../toSelfContact';

describe('toSelfContact', () => {
	it('is the chat account’s contact once it loaded', () => {
		const contact = {
			id: 'contact-1',
			sub: '42',
			iss: 'webitel',
		};

		expect(
			toSelfContact({
				account: {
					contact,
				},
				webitelUserId: '7',
			}),
		).toBe(contact);
	});

	it('is the webitel contact of the user id while the account is unknown', () => {
		expect(
			toSelfContact({
				account: null,
				webitelUserId: 42,
			}),
		).toEqual({
			iss: 'webitel',
			sub: '42',
		});
	});

	it('is unknown when neither is', () => {
		expect(
			toSelfContact({
				account: null,
				webitelUserId: '',
			}),
		).toBeUndefined();
	});
});
