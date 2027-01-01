import { describe, expect, it } from 'vitest';

import { TransferTab } from '../../../../../transfer/enums/TransferTab.enum';
import { getTransferActionAvailability } from '../getTransferActionAvailability';

const NONE = {
	blind: false,
	consult: false,
};
const BOTH = {
	blind: true,
	consult: true,
};

describe('getTransferActionAvailability', () => {
	it('disables every button by default', () => {
		const availability = getTransferActionAvailability({
			phone: '',
			tab: TransferTab.Agents,
			hasSelection: false,
			hasSelectionDestination: false,
		});

		expect(availability.byPhone).toEqual(NONE);
		expect(availability.bySelection).toEqual(NONE);
	});

	it('enables the number buttons for a typed number, on any tab', () => {
		for (const tab of Object.values(TransferTab)) {
			const availability = getTransferActionAvailability({
				phone: '1001',
				tab,
				hasSelection: false,
				hasSelectionDestination: false,
			});

			expect(availability.byPhone).toEqual(BOTH);
			expect(availability.bySelection).toEqual(NONE);
		}
	});

	it('treats a blank number as no number', () => {
		const availability = getTransferActionAvailability({
			phone: '   ',
			tab: TransferTab.Agents,
			hasSelection: false,
			hasSelectionDestination: false,
		});

		expect(availability.byPhone).toEqual(NONE);
	});

	it('treats a number of only non-dialable characters as no number', () => {
		const availability = getTransferActionAvailability({
			phone: ' ( - ) ',
			tab: TransferTab.Agents,
			hasSelection: false,
			hasSelectionDestination: false,
		});

		expect(availability.byPhone).toEqual(NONE);
	});

	it('hands the buttons over to the selected row even when a number is typed', () => {
		const availability = getTransferActionAvailability({
			phone: '1001',
			tab: TransferTab.Queues,
			hasSelection: true,
			hasSelectionDestination: true,
		});

		expect(availability.byPhone).toEqual(NONE);
		expect(availability.bySelection).toEqual(BOTH);
	});

	it.each([
		[
			TransferTab.Agents,
			{
				blind: false,
				consult: true,
			},
		],
		[
			TransferTab.Queues,
			BOTH,
		],
		[
			TransferTab.Users,
			{
				blind: true,
				consult: false,
			},
		],
		[
			TransferTab.Dialplans,
			{
				blind: true,
				consult: false,
			},
		],
	])('allows a selected %s row only the modes of that tab', (tab, expected) => {
		const availability = getTransferActionAvailability({
			phone: '',
			tab,
			hasSelection: true,
			hasSelectionDestination: true,
		});

		expect(availability.bySelection).toEqual(expected);
	});

	it('disables every button for a selected row with nothing to send to', () => {
		const availability = getTransferActionAvailability({
			phone: '1001',
			tab: TransferTab.Users,
			hasSelection: true,
			hasSelectionDestination: false,
		});

		expect(availability.byPhone).toEqual(NONE);
		expect(availability.bySelection).toEqual(NONE);
	});
});
