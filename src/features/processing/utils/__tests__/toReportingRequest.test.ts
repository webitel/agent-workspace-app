import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { ReportingDraft } from '../../types/Reporting.types';
import { toReportingRequest } from '../toReportingRequest';

const NEXT_DISTRIBUTE_AT = Date.UTC(2026, 11, 10, 15, 30);

const draft = (overrides: Partial<ReportingDraft> = {}): ReportingDraft => ({
	isSuccessful: true,
	description: 'called back',
	isNextCallScheduled: true,
	nextDistributeAt: NEXT_DISTRIBUTE_AT,
	...overrides,
});

describe('toReportingRequest', () => {
	beforeEach(() => {
		localStorage.setItem('user-timezone-setting', 'Europe/Kyiv');
	});

	afterEach(() => {
		localStorage.removeItem('user-timezone-setting');
	});

	it('sends a success with its description and no next call', () => {
		expect(
			toReportingRequest(draft(), {
				canScheduleNextCall: true,
			}),
		).toEqual({
			success: true,
			description: 'called back',
		});
	});

	it('schedules the next call for a failure on a member call, as naive UTC', () => {
		expect(
			toReportingRequest(
				draft({
					isSuccessful: false,
				}),
				{
					canScheduleNextCall: true,
				},
			),
		).toEqual({
			success: false,
			description: 'called back',
			nextDistributeAt: Date.UTC(2026, 11, 10, 17, 30),
		});
	});

	it('does not schedule the next call when the agent chose not to', () => {
		const request = toReportingRequest(
			draft({
				isSuccessful: false,
				isNextCallScheduled: false,
			}),
			{
				canScheduleNextCall: true,
			},
		);

		expect(request).not.toHaveProperty('nextDistributeAt');
	});

	it('does not schedule the next call for a call with no member behind it', () => {
		const request = toReportingRequest(
			draft({
				isSuccessful: false,
			}),
			{
				canScheduleNextCall: false,
			},
		);

		expect(request).not.toHaveProperty('nextDistributeAt');
	});
});
