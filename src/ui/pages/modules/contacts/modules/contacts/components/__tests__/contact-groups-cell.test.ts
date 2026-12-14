import { mount } from '@vue/test-utils';
import type { ContactsContactGroup } from '@webitel/api-services/gen/models';
import { ChipColor } from '@webitel/ui-sdk/enums';
import { describe, expect, it, vi } from 'vitest';

import ContactGroupsCell from '../contact-groups-cell.vue';

/**
 * `WtDisplayChipItems` is a `defineAsyncComponent` in ui-sdk, which a
 * `global.stubs` entry does not replace, so the module is mocked as in
 * contact-phones-cell.test.ts. The "+N" count and the tooltip are the
 * component's; the cell only decides what it is given
 */
vi.mock('@webitel/ui-sdk/components', () => ({
	WtDisplayChipItems: {
		name: 'WtDisplayChipItems',
		props: [
			'items',
			'chipColor',
			'trigger',
		],
		template:
			'<div class="chip-items"><slot name="first-item" /><div class="tooltip-text"><slot name="items" /></div></div>',
	},
}));

const membership = (name?: string): ContactsContactGroup => ({
	group: name
		? {
				id: `id-${name}`,
				name,
			}
		: undefined,
});

const mountCell = (groups?: ContactsContactGroup[]) =>
	mount(ContactGroupsCell, {
		props: {
			groups,
		},
	});

const chipItemsOf = (wrapper: ReturnType<typeof mountCell>) =>
	wrapper.findComponent({
		name: 'WtDisplayChipItems',
	});

describe('contact-groups-cell', () => {
	it('shows the first group', () => {
		const wrapper = mountCell([
			membership('VIP'),
			membership('Debtors'),
		]);

		expect(wrapper.find('.contact-groups-cell__value').text()).toBe('VIP');
	});

	it('gives every group to the counter chip, shown on hover in the secondary color', () => {
		const chipItems = chipItemsOf(
			mountCell([
				membership('VIP'),
				membership('Debtors'),
				membership('Partners'),
			]),
		);

		expect(chipItems.props('items')).toEqual([
			{
				id: 'id-VIP',
				name: 'VIP',
			},
			{
				id: 'id-Debtors',
				name: 'Debtors',
			},
			{
				id: 'id-Partners',
				name: 'Partners',
			},
		]);
		expect(chipItems.props('trigger')).toBe('hover');
		expect(chipItems.props('chipColor')).toBe(ChipColor.SECONDARY);
	});

	it('lists every group in the tooltip, the shown one included, in order', () => {
		const wrapper = mountCell([
			membership('VIP'),
			membership('Debtors'),
			membership('Partners'),
		]);

		expect(
			wrapper.findAll('.tooltip-text > div').map((row) => row.text()),
		).toEqual([
			'VIP',
			'Debtors',
			'Partners',
		]);
	});

	it('shows "No group" and no counter chip when the contact has no groups', () => {
		for (const wrapper of [
			mountCell([]),
			mountCell(),
			mountCell([
				membership(),
			]),
		]) {
			expect(chipItemsOf(wrapper).exists()).toBe(false);
			expect(wrapper.find('.contact-groups-cell__empty').text()).toBe(
				'ui.pages.contacts.groups.noGroup',
			);
		}
	});

	it('skips memberships without a group name', () => {
		const wrapper = mountCell([
			membership(),
			membership('VIP'),
			membership('Debtors'),
		]);

		expect(wrapper.find('.contact-groups-cell__value').text()).toBe('VIP');
		expect(chipItemsOf(wrapper).props('items')).toHaveLength(2);
	});
});
