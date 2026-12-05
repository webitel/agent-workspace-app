import { describe, expect, it, vi } from 'vitest';
import type { Call } from 'webitel-sdk';

import { OfferKind } from '../../../../ui/notifications/modules/offers/types/Offer.types';
import { maskNumber, toCallOfferContent } from '../toCallOfferContent';

// the shared i18n instance can't be constructed under the global vue-i18n mock
vi.mock('../../../../app/locale/i18n', () => ({
	default: {
		global: {
			t: (key: string) => key,
		},
	},
}));

const buildCall = (overrides: Partial<Call> = {}): Call =>
	({
		id: 'call-1',
		displayName: 'John Smith',
		displayNumber: '380671234678',
		hideNumber: false,
		hideContact: false,
		queue: null,
		task: null,
		...overrides,
	}) as unknown as Call;

describe('maskNumber', () => {
	it('keeps a constant-width mask regardless of the number length', () => {
		expect(maskNumber('380671234678')).toBe('*****678');
		expect(maskNumber('1234')).toBe('*****234');
	});

	it('exposes nothing when the number is too short to mask', () => {
		expect(maskNumber('678')).toBe('*****');
		expect(maskNumber('1')).toBe('*****');
	});

	it('returns undefined for a missing number', () => {
		expect(maskNumber(undefined)).toBeUndefined();
	});
});

describe('toCallOfferContent', () => {
	it('maps an identified contact', () => {
		expect(toCallOfferContent(buildCall())).toEqual({
			kind: OfferKind.Call,
			name: 'John Smith',
			identifier: '380671234678',
			source: undefined,
			offeredAt: undefined,
			acceptTimeoutSec: undefined,
		});
	});

	// `displayName` is '' when the platform has nothing better than the number
	it('drops the name when the contact was not identified', () => {
		const content = toCallOfferContent(
			buildCall({
				displayName: '',
			}),
		);

		expect(content.name).toBeUndefined();
		expect(content.identifier).toBe('380671234678');
	});

	it('fails closed on hideContact even when a name is present', () => {
		const content = toCallOfferContent(
			buildCall({
				hideContact: true,
			}),
		);

		expect(content.name).toBeUndefined();
	});

	it('masks the number when the call hides it, keeping the name', () => {
		const content = toCallOfferContent(
			buildCall({
				hideNumber: true,
			}),
		);

		expect(content.name).toBe('John Smith');
		expect(content.identifier).toBe('*****678');
	});

	it('exposes the queue as the source line', () => {
		const content = toCallOfferContent(
			buildCall({
				queue: {
					queue_name: 'Support',
				},
			} as Partial<Call>),
		);

		expect(content.source).toEqual({
			label: 'objects.queue.queue',
			value: 'Support',
		});
	});

	// a call outside a queue has no distributing task, so no accept deadline
	it('leaves the time to accept out without a task', () => {
		const content = toCallOfferContent(buildCall());

		expect(content.offeredAt).toBeUndefined();
		expect(content.acceptTimeoutSec).toBeUndefined();
	});

	it('takes the accept deadline from the distributing task', () => {
		const content = toCallOfferContent(
			buildCall({
				task: {
					createdAt: 1_700_000_005_000,
					acceptTimeoutSec: 30,
				},
			} as unknown as Partial<Call>),
		);

		expect(content.offeredAt).toBe(1_700_000_005_000);
		expect(content.acceptTimeoutSec).toBe(30);
	});
});
