import { describe, expect, it } from 'vitest';

import { toDialedCallIds } from '../toDialedCallIds';

describe('toDialedCallIds', () => {
	it('is null when the SDK returns nothing, as for a failed web phone dial', () => {
		expect(toDialedCallIds(undefined)).toBeNull();
	});

	it('keeps the sip id the web phone dial returns', () => {
		expect(
			toDialedCallIds({
				sipId: 'abc123',
			}),
		).toEqual({
			sipId: 'abc123',
		});
	});

	it('keeps the call id the dial without a web phone returns', () => {
		expect(
			toDialedCallIds({
				callId: 'call-1',
			}),
		).toEqual({
			callId: 'call-1',
		});
	});

	it('is null for an empty id', () => {
		expect(
			toDialedCallIds({
				callId: '',
			}),
		).toBeNull();
	});
});
