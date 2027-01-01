import { createTestingPinia } from '@pinia/testing';
import { flushPromises, mount } from '@vue/test-utils';
import { setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

const getUsersStatusMock = vi.fn();

vi.mock('@webitel/api-services/api', () => ({
	AgentsAPI: {
		getUsersStatus: (...args: unknown[]) => getUsersStatusMock(...args),
	},
}));

vi.mock(
	'../../../../../../../../features/userinfo/stores/userinfoStore',
	() => ({
		useUserinfoStore: () => ({
			userId: 'me',
		}),
	}),
);

import { useTransferUsersDataListStore } from '../../store/transferUsersDataList';
import TransferUsersTable from '../transfer-users-table.vue';

const WtTableStub = defineComponent({
	name: 'WtTableStub',
	props: [
		'data',
		'activeRow',
		'onLoading',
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
	const wrapper = mount(TransferUsersTable, {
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

describe('TransferUsersTable', () => {
	beforeEach(() => {
		setActivePinia(
			createTestingPinia({
				stubActions: false,
			}),
		);
		getUsersStatusMock.mockReset();
		getUsersStatusMock.mockResolvedValue({
			items: [
				{
					id: '1',
					name: 'John Doe',
					extension: '101',
				},
				{
					id: '2',
					name: 'Ann Lee',
				},
			],
			next: false,
		});
	});

	it('loads the first page once, with the search', async () => {
		mountTable({
			search: 'jo',
		});
		await flushPromises();

		expect(getUsersStatusMock).toHaveBeenCalledTimes(1);
		expect(getUsersStatusMock).toHaveBeenCalledWith(
			expect.objectContaining({
				search: 'jo',
				page: 1,
			}),
		);
	});

	it('reloads the list when the search changes', async () => {
		const wrapper = mountTable();
		await flushPromises();

		await wrapper.setProps({
			search: 'ann',
		});
		await flushPromises();

		expect(getUsersStatusMock).toHaveBeenCalledTimes(2);
		expect(getUsersStatusMock).toHaveBeenLastCalledWith(
			expect.objectContaining({
				search: 'ann',
				page: 1,
			}),
		);
	});

	it('loads the next page on scroll only while there is one', async () => {
		getUsersStatusMock.mockResolvedValueOnce({
			items: [
				{
					id: '1',
					name: 'John Doe',
				},
			],
			next: true,
		});
		const wrapper = mountTable();
		await flushPromises();
		const onLoading = wrapper.findComponent(WtTableStub).props('onLoading');

		await onLoading();
		await flushPromises();
		expect(getUsersStatusMock).toHaveBeenCalledTimes(2);
		expect(getUsersStatusMock).toHaveBeenLastCalledWith(
			expect.objectContaining({
				page: 2,
			}),
		);

		await onLoading();
		await flushPromises();
		expect(getUsersStatusMock).toHaveBeenCalledTimes(2);
	});

	it('clears the rows on unmount without loading the list again (ADR-0029)', async () => {
		const wrapper = mountTable();
		await flushPromises();

		wrapper.unmount();
		await flushPromises();

		expect(useTransferUsersDataListStore().dataList).toEqual([]);
		expect(getUsersStatusMock).toHaveBeenCalledTimes(1);
	});

	it('loads the list again on a remount with the same search', async () => {
		mountTable({
			search: 'jo',
		}).unmount();
		await flushPromises();

		mountTable({
			search: 'jo',
		});
		await flushPromises();

		expect(getUsersStatusMock).toHaveBeenCalledTimes(2);
		expect(getUsersStatusMock).toHaveBeenLastCalledWith(
			expect.objectContaining({
				search: 'jo',
				page: 1,
			}),
		);
	});

	it('selects a clicked row and passes it to the table as active', async () => {
		const wrapper = mountTable();
		await flushPromises();
		const table = wrapper.findComponent(WtTableStub);

		table.vm.$emit('row-click', {
			data: table.props('data')[1],
		});
		await flushPromises();

		expect(wrapper.props('selectedRowId')).toBe('2');
		expect(table.props('activeRow')).toEqual(
			expect.objectContaining({
				id: '2',
			}),
		);
	});

	it('clears the selection on a second click on the selected row (AC_13.07.10)', async () => {
		const wrapper = mountTable({
			selectedRowId: '2',
		});
		await flushPromises();
		const table = wrapper.findComponent(WtTableStub);

		table.vm.$emit('row-click', {
			data: table.props('data')[1],
		});
		await flushPromises();

		expect(wrapper.props('selectedRowId')).toBeNull();
		expect(table.props('activeRow')).toBeNull();
	});

	it('clears the selection when the new list does not have the row', async () => {
		const wrapper = mountTable();
		await flushPromises();
		const table = wrapper.findComponent(WtTableStub);
		const oldRow = table.props('data')[0];
		let answerSearch: (response: unknown) => void = () => {};
		getUsersStatusMock.mockReturnValueOnce(
			new Promise((resolve) => {
				answerSearch = resolve;
			}),
		);

		await wrapper.setProps({
			search: 'ann',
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
					name: 'Ann Lee',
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
		getUsersStatusMock.mockReturnValueOnce(
			new Promise((resolve) => {
				answerSearch = resolve;
			}),
		);

		await wrapper.setProps({
			search: 'jo',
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
					name: 'John Doe',
				},
			],
			next: false,
		});
		await flushPromises();

		expect(table.props('data')).toHaveLength(1);
		expect(wrapper.props('selectedRowId')).toBe('1');
	});
});
