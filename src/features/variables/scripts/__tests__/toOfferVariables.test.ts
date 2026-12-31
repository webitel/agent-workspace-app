import { describe, expect, it } from 'vitest';

import { toOfferVariables } from '../toOfferVariables';

describe('toOfferVariables', () => {
	it("makes a line per variable, in the map's order", () => {
		expect(
			toOfferVariables({
				CustomerID: '458732',
				Region: 'EU',
			}),
		).toEqual([
			{
				label: 'CustomerID',
				value: '458732',
			},
			{
				label: 'Region',
				value: 'EU',
			},
		]);
	});

	it('formats values for a line', () => {
		const [line] =
			toOfferVariables({
				Plan: {
					tier: 'gold',
				},
			}) ?? [];

		expect(line.value).toBe('{"tier":"gold"}');
	});

	it('gives no lines when there are no variables', () => {
		expect(toOfferVariables(undefined)).toBeUndefined();
		expect(toOfferVariables({})).toBeUndefined();
	});
});
