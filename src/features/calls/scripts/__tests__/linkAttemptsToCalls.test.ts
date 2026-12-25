import { describe, expect, it } from 'vitest';
import { type Call, CallDirection } from 'webitel-sdk';

import type { OutboundCallAttempt } from '../../types/OutboundCallAttempt.types';
import { linkAttemptsToCalls } from '../linkAttemptsToCalls';

const buildCall = (
	id: string,
	{
		isFromThisTab = false,
		...overrides
	}: Partial<Call> & {
		isFromThisTab?: boolean;
	} = {},
) =>
	({
		id,
		direction: CallDirection.Outbound,
		sipId: null,
		parentId: null,
		isFromThisInstance: () => isFromThisTab,
		...overrides,
	}) as unknown as Call;

const buildAttempt = (
	overrides: Partial<OutboundCallAttempt> = {},
): OutboundCallAttempt => ({
	id: 'attempt-1',
	destination: '100',
	placedCall: null,
	callIdsBeforeDial: new Set(),
	dialedCallIds: null,
	isHangupRequested: false,
	...overrides,
});

describe('linkAttemptsToCalls', () => {
	describe('while the dial request is open', () => {
		it('takes the call placed from this tab, not an earlier one dialled elsewhere', () => {
			const ownCall = buildCall('own-call', {
				isFromThisTab: true,
			});

			expect(
				linkAttemptsToCalls({
					attempts: [
						buildAttempt(),
					],
					callList: [
						buildCall('foreign-call'),
						ownCall,
					],
				}),
			).toEqual([
				{
					attemptId: 'attempt-1',
					call: ownCall,
				},
			]);
		});

		it('does not take a call listed before the dial', () => {
			expect(
				linkAttemptsToCalls({
					attempts: [
						buildAttempt({
							callIdsBeforeDial: new Set([
								'old-call',
							]),
						}),
					],
					callList: [
						buildCall('old-call', {
							isFromThisTab: true,
						}),
					],
				}),
			).toEqual([]);
		});

		it('does not take an inbound call', () => {
			expect(
				linkAttemptsToCalls({
					attempts: [
						buildAttempt(),
					],
					callList: [
						buildCall('inbound-call', {
							isFromThisTab: true,
							direction: CallDirection.Inbound,
						}),
					],
				}),
			).toEqual([]);
		});

		it('does not take a Consult call placed from this tab', () => {
			expect(
				linkAttemptsToCalls({
					attempts: [
						buildAttempt({
							callIdsBeforeDial: new Set([
								'original-call',
							]),
						}),
					],
					callList: [
						buildCall('original-call'),
						buildCall('consult-call', {
							isFromThisTab: true,
							parentId: 'original-call',
						}),
					],
				}),
			).toEqual([]);
		});
	});

	describe('with the ids the dial returned', () => {
		it.each([
			{
				idName: 'sip id',
				dialedCallIds: {
					sipId: 'abcfromtag',
				},
			},
			{
				idName: 'call id',
				dialedCallIds: {
					callId: 'own-call',
				},
			},
		])('takes the call its $idName names, not one placed from this tab earlier', ({
			dialedCallIds,
		}) => {
			const ownCall = buildCall('own-call', {
				sipId: 'abc',
			});

			expect(
				linkAttemptsToCalls({
					attempts: [
						buildAttempt({
							dialedCallIds,
						}),
					],
					callList: [
						buildCall('other-call', {
							isFromThisTab: true,
						}),
						ownCall,
					],
				}),
			).toEqual([
				{
					attemptId: 'attempt-1',
					call: ownCall,
				},
			]);
		});

		it('swaps the call it held for the one its ids name', () => {
			const heldCall = buildCall('held-call', {
				isFromThisTab: true,
			});
			const ownCall = buildCall('own-call');

			expect(
				linkAttemptsToCalls({
					attempts: [
						buildAttempt({
							placedCall: heldCall,
							dialedCallIds: {
								callId: 'own-call',
							},
						}),
					],
					callList: [
						heldCall,
						ownCall,
					],
				}),
			).toEqual([
				{
					attemptId: 'attempt-1',
					call: ownCall,
				},
			]);
		});

		it('gives up the call it held once its ids name another that has not rung', () => {
			const heldCall = buildCall('held-call', {
				isFromThisTab: true,
			});

			expect(
				linkAttemptsToCalls({
					attempts: [
						buildAttempt({
							placedCall: heldCall,
							dialedCallIds: {
								callId: 'own-call',
							},
						}),
					],
					callList: [
						heldCall,
					],
				}),
			).toEqual([
				{
					attemptId: 'attempt-1',
					call: null,
				},
			]);
		});

		it('keeps its own call after the call leaves the list', () => {
			expect(
				linkAttemptsToCalls({
					attempts: [
						buildAttempt({
							placedCall: buildCall('own-call'),
							dialedCallIds: {
								callId: 'own-call',
							},
						}),
					],
					callList: [],
				}),
			).toEqual([]);
		});
	});
});
