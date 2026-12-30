import { createTestingPinia } from '@pinia/testing';
import { flushPromises, mount } from '@vue/test-utils';
import { setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

const getDialplansListMock = vi.fn();

vi.mock('@webitel/api-services/api', () => ({
	DialplansAPI: {
		getList: (...args: unknown[]) => getDialplansListMock(...args),
	},
}));

import { useTransferDialplansDataListStore } from '../../store/transferDialplansDataList';
import TransferDialplansTable from '../transfer-dialplans-table.vue';

const WtTableStub = defineComponent({
	name: 'WtTableStub',
	props: [
		'data',
		'activeRow',
	],
	emits: [
		'row-click',
	],
	setup: () => () => h('div'),
});

function mountTable({
	search = '',
	selectedRowId = null,
}: {
	search?: string;
	selectedRowId?: string | null;
} = {}) {
	const wrapper = mount(TransferDialplansTable, {
		props: {
			search,
			selectedRowId,
			'onUpdate:selectedRowId': (id: string | null) =>
				wrapper.setProps({
					selectedRowId: id,
				}),
		},
		global: {
			stubs: {
				'wt-table': WtTableStub,
			},
		},
	});
	return wrapper;
}

describe('TransferDialplansTable', () => {
	beforeEach(() => {
		setActivePinia(
			createTestingPinia({
				stubActions: false,
			}),
		);
		getDialplansListMock.mockReset();
		getDialplansListMock.mockResolvedValue({
			items: [
				{
					id: '1',
					name: 'Sales',
				},
			],
			next: false,
		});
	});

	it('loads the first page once, with the search', async () => {
		mountTable({
			search: 'sa',
		});
		await flushPromises();

		expect(getDialplansListMock).toHaveBeenCalledTimes(1);
		expect(getDialplansListMock).toHaveBeenCalledWith(
			expect.objectContaining({
				search: 'sa',
				page: 1,
			}),
		);
	});

	it('clears the rows on unmount without loading the list again (ADR-0029)', async () => {
		const wrapper = mountTable();
		await flushPromises();

		expect(useTransferDialplansDataListStore().dataList).toHaveLength(1);

		wrapper.unmount();
		await flushPromises();

		expect(useTransferDialplansDataListStore().dataList).toEqual([]);
		expect(getDialplansListMock).toHaveBeenCalledTimes(1);
	});

	it('clears the selection on a second click on the selected row', async () => {
		const wrapper = mountTable();
		await flushPromises();
		const table = wrapper.findComponent(WtTableStub);
		const row = table.props('data')[0];

		table.vm.$emit('row-click', {
			data: row,
		});
		await flushPromises();
		expect(wrapper.props('selectedRowId')).toBe('1');

		table.vm.$emit('row-click', {
			data: row,
		});
		await flushPromises();
		expect(wrapper.props('selectedRowId')).toBeNull();
	});

	it('clears the selection when the new list does not have the row', async () => {
		const wrapper = mountTable();
		await flushPromises();
		const table = wrapper.findComponent(WtTableStub);
		const oldRow = table.props('data')[0];
		let answerSearch: (response: unknown) => void = () => {};
		getDialplansListMock.mockReturnValueOnce(
			new Promise((resolve) => {
				answerSearch = resolve;
			}),
		);

		await wrapper.setProps({
			search: 'sup',
		});
		await flushPromises();
		table.vm.$emit('row-click', {
			data: oldRow,
		});
		await flushPromises();
		expect(wrapper.props('selectedRowId')).toBe('1');

		answerSearch({
			items: [
				{
					id: '2',
					name: 'Support',
				},
			],
			next: false,
		});
		await flushPromises();

		expect(table.props('data')).toEqual([
			expect.objectContaining({
				id: '2',
			}),
		]);
		expect(wrapper.props('selectedRowId')).toBeNull();
	});

	it('keeps the selection when the new list still has the row', async () => {
		const wrapper = mountTable();
		await flushPromises();
		const table = wrapper.findComponent(WtTableStub);
		const oldRow = table.props('data')[0];
		let answerSearch: (response: unknown) => void = () => {};
		getDialplansListMock.mockReturnValueOnce(
			new Promise((resolve) => {
				answerSearch = resolve;
			}),
		);

		await wrapper.setProps({
			search: 's',
		});
		await flushPromises();
		table.vm.$emit('row-click', {
			data: oldRow,
		});
		await flushPromises();
		expect(wrapper.props('selectedRowId')).toBe('1');

		answerSearch({
			items: [
				{
					id: '1',
					name: 'Sales',
				},
				{
					id: '2',
					name: 'Support',
				},
			],
			next: false,
		});
		await flushPromises();

		expect(table.props('data')).toHaveLength(2);
		expect(wrapper.props('selectedRowId')).toBe('1');
	});
});
