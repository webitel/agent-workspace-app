import { createTestingPinia } from '@pinia/testing';
import { flushPromises } from '@vue/test-utils';
import { setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getDialplansListMock = vi.fn();

vi.mock('@webitel/api-services/api', () => ({
	DialplansAPI: {
		getList: (...args: unknown[]) => getDialplansListMock(...args),
	},
}));

import { useTransferDialplansDataListStore } from '../transferDialplansDataList';

describe('useTransferDialplansDataListStore', () => {
	beforeEach(() => {
		setActivePinia(
			createTestingPinia({
				stubActions: false,
			}),
		);
		getDialplansListMock.mockReset();
		getDialplansListMock.mockResolvedValue({
			items: [],
			next: false,
		});
	});

	it('passes the search on, requesting only the fields a row shows', async () => {
		const store = useTransferDialplansDataListStore();
		await store.setupStore();
		store.addFilter({
			name: 'search',
			value: 'sup',
		});
		await flushPromises();

		expect(getDialplansListMock).toHaveBeenCalledTimes(1);
		expect(getDialplansListMock).toHaveBeenCalledWith(
			expect.objectContaining({
				search: 'sup',
				page: 1,
				allowTransfer: true,
				fields: expect.arrayContaining([
					'id',
					'name',
					'description',
				]),
			}),
		);
	});

	it('appends the next page when the previous one reported more', async () => {
		getDialplansListMock.mockResolvedValueOnce({
			items: [
				{
					id: '1',
					name: 'First',
				},
			],
			next: true,
		});
		getDialplansListMock.mockResolvedValueOnce({
			items: [
				{
					id: '2',
					name: 'Second',
				},
			],
			next: false,
		});
		const store = useTransferDialplansDataListStore();
		await store.setupStore();
		store.addFilter({
			name: 'search',
			value: '',
		});
		await flushPromises();
		await store.appendToDataList();
		await flushPromises();

		expect(getDialplansListMock).toHaveBeenLastCalledWith(
			expect.objectContaining({
				page: 2,
			}),
		);
		expect(store.dataList).toEqual([
			expect.objectContaining({
				id: '1',
			}),
			expect.objectContaining({
				id: '2',
			}),
		]);
		expect(store.next).toBe(false);
	});

	it('holds the dialplans as transfer rows, with an empty description when there is none', async () => {
		getDialplansListMock.mockResolvedValue({
			items: [
				{
					id: '7',
					name: 'Support',
				},
			],
			next: false,
		});
		const store = useTransferDialplansDataListStore();
		await store.setupStore();
		store.addFilter({
			name: 'search',
			value: '',
		});
		await flushPromises();

		expect(store.dataList).toEqual([
			{
				id: '7',
				name: 'Support',
				description: '',
			},
		]);
	});
});
