import { ChipColor } from '@webitel/ui-sdk/enums';
import { describe, expect, it } from 'vitest';

import { toStatusTypeChip } from '../toStatusTypeChip';

const breakOutText = 'Break Out';

describe('toStatusTypeChip', () => {
	it('shows the activity type in green when Online', () => {
		expect(
			toStatusTypeChip({
				status: 'online',
				onlineSkill: {
					name: 'Manual outbound calls',
				},
				breakOutText,
			}),
		).toEqual({
			text: 'Manual outbound calls',
			color: ChipColor.SUCCESS,
		});
	});

	it('shows no chip when Online without an activity type', () => {
		expect(
			toStatusTypeChip({
				status: 'online',
				breakOutText,
			}),
		).toBeNull();
	});

	it('shows the pause cause in orange on Pause', () => {
		expect(
			toStatusTypeChip({
				status: 'pause',
				pauseCause: 'Lunch',
				breakOutText,
			}),
		).toEqual({
			text: 'Lunch',
			color: ChipColor.WARNING,
		});
	});

	it.each([
		undefined,
		null,
		'',
	])('shows no chip on a Pause without a cause (%s)', (pauseCause) => {
		expect(
			toStatusTypeChip({
				status: 'pause',
				pauseCause,
				breakOutText,
			}),
		).toBeNull();
	});

	it('shows "Break out" in red on break out', () => {
		expect(
			toStatusTypeChip({
				status: 'break_out',
				breakOutText,
			}),
		).toEqual({
			text: breakOutText,
			color: ChipColor.ERROR,
		});
	});

	it('shows no chip when Offline, even with a leftover type', () => {
		expect(
			toStatusTypeChip({
				status: 'offline',
				onlineSkill: {
					name: 'Manual outbound calls',
				},
				pauseCause: 'Lunch',
				breakOutText,
			}),
		).toBeNull();
	});

	it('shows no chip before the agent status is known', () => {
		expect(
			toStatusTypeChip({
				breakOutText,
			}),
		).toBeNull();
	});
});
