import { beforeEach, describe, expect, it, vi } from 'vitest';

const getDialplansListMock = vi.fn();

vi.mock('@webitel/api-services/api', () => ({
	DialplansAPI: {
		getList: (...args: unknown[]) => getDialplansListMock(...args),
	},
}));

import { transferDialplansApiModule } from '../transferDialplansApiModule';

describe('transferDialplansApiModule', () => {
	beforeEach(() => {
		getDialplansListMock.mockReset();
	});

	it('always asks for dialplans that allow a transfer, whatever the caller passes', async () => {
		getDialplansListMock.mockResolvedValue({
			items: [],
		});

		await transferDialplansApiModule.getList({
			search: 'sup',
			page: 2,
			allowTransfer: false,
		});

		expect(getDialplansListMock).toHaveBeenCalledWith({
			search: 'sup',
			page: 2,
			allowTransfer: true,
		});
	});

	it('gives each dialplan its name and description, and keeps the next flag (AC_13.07.07)', async () => {
		getDialplansListMock.mockResolvedValue({
			items: [
				{
					id: '7',
					name: 'Support',
					description: 'Tier 1',
					pattern: '^1$',
				},
			],
			next: true,
		});

		expect(await transferDialplansApiModule.getList()).toEqual({
			items: [
				{
					id: '7',
					name: 'Support',
					description: 'Tier 1',
				},
			],
			next: true,
		});
	});

	it('keeps a dialplan without a name or a description, but not one without an id', async () => {
		getDialplansListMock.mockResolvedValue({
			items: [
				{
					id: '3',
				},
				{
					name: 'No id',
				},
			],
		});

		expect((await transferDialplansApiModule.getList()).items).toEqual([
			{
				id: '3',
				name: '',
				description: '',
			},
		]);
	});

	it('returns no rows and no next page when the response has neither', async () => {
		getDialplansListMock.mockResolvedValue({});

		expect(await transferDialplansApiModule.getList()).toEqual({
			items: [],
			next: false,
		});
	});
});
