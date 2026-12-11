import { describe, expect, it } from 'vitest';
import type { Call } from 'webitel-sdk';

import { OfferKind } from '../../../../ui/notifications/modules/offers/types/Offer.types';
import { maskNumber, toCallOfferContent } from '../toCallOfferContent';

const buildCall = (overrides: Partial<Call> = {}): Call =>
	({
		id: 'call-1',
		displayName: 'John Smith',
		displayNumber: '380671234678',
		hideNumber: false,
		hideContact: false,
		queue: null,
		task: {
			offeringAt: 1_700_000_000_000,
			acceptTimeoutSec: 30,
		},
		variables: {},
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
			queueName: undefined,
			offeredAt: 1_700_000_000_000,
			acceptTimeoutSec: 30,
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

	it('exposes the queue name', () => {
		const content = toCallOfferContent(
			buildCall({
				queue: {
					queue_name: 'Support',
				},
			} as Partial<Call>),
		);

		expect(content.queueName).toBe('Support');
	});

	// ADR-0009: the call's own payload, not its queue task's variables
	it("lists the call's variables, not its task's", () => {
		const content = toCallOfferContent(
			buildCall({
				variables: {
					orderId: '42',
				},
				task: {
					offeringAt: 1_700_000_000_000,
					acceptTimeoutSec: 30,
					variables: {
						queueOnly: 'x',
					},
				},
			} as unknown as Partial<Call>),
		);

		expect(content.variables).toEqual([
			{
				label: 'orderId',
				value: '42',
			},
		]);
	});

	// a call that did not come from a queue has no task, so no accept deadline
	it('hides the time to accept for a call with no task', () => {
		const content = toCallOfferContent(
			buildCall({
				task: null,
			}),
		);

		expect(content.offeredAt).toBeUndefined();
		expect(content.acceptTimeoutSec).toBeUndefined();
	});

	it('hides the time to accept until the task is offered', () => {
		const content = toCallOfferContent(
			buildCall({
				task: {
					offeringAt: 0,
					acceptTimeoutSec: 0,
				},
			} as unknown as Partial<Call>),
		);

		expect(content.offeredAt).toBeUndefined();
		expect(content.acceptTimeoutSec).toBeUndefined();
	});
});
