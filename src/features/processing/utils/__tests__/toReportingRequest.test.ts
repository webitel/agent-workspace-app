import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { ReportingFormValues } from '../../types/Reporting.types';
import { toReportingRequest } from '../toReportingRequest';

const NEXT_DISTRIBUTE_AT = Date.UTC(2026, 11, 10, 15, 30);

const formValues = (
	overrides: Partial<ReportingFormValues> = {},
): ReportingFormValues => ({
	isSuccessful: true,
	description: 'called back',
	isNextDistributionScheduled: true,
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

	it('sends a success with its description and no next distribution', () => {
		expect(
			toReportingRequest(formValues(), {
				canScheduleNextDistribution: true,
			}),
		).toEqual({
			success: true,
			description: 'called back',
		});
	});

	it('schedules the next distribution for a failure on a member call, as naive UTC', () => {
		expect(
			toReportingRequest(
				formValues({
					isSuccessful: false,
				}),
				{
					canScheduleNextDistribution: true,
				},
			),
		).toEqual({
			success: false,
			description: 'called back',
			nextDistributeAt: Date.UTC(2026, 11, 10, 17, 30),
		});
	});

	it('does not schedule the next distribution when the agent chose not to', () => {
		const request = toReportingRequest(
			formValues({
				isSuccessful: false,
				isNextDistributionScheduled: false,
			}),
			{
				canScheduleNextDistribution: true,
			},
		);

		expect(request).not.toHaveProperty('nextDistributeAt');
	});

	it('does not schedule the next distribution for a call with no member behind it', () => {
		const request = toReportingRequest(
			formValues({
				isSuccessful: false,
			}),
			{
				canScheduleNextDistribution: false,
			},
		);

		expect(request).not.toHaveProperty('nextDistributeAt');
	});
});
