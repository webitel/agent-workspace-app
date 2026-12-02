import { mount } from '@vue/test-utils';
import type { ContactsContactGroup } from '@webitel/api-services/gen/models';
import { describe, expect, it, vi } from 'vitest';

import ContactGroupsCell from '../contact-groups-cell.vue';

vi.mock('@webitel/ui-sdk/components', () => ({
	WtTooltip: {
		template:
			'<div class="tooltip"><slot name="activator" /><div class="tooltip-text"><slot /></div></div>',
	},
	WtChip: {
		template: '<span class="more-chip"><slot /></span>',
	},
}));

const membership = (name?: string): ContactsContactGroup => ({
	group: name
		? {
				id: name,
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

describe('contact-groups-cell', () => {
	it('shows the first group', () => {
		const wrapper = mountCell([
			membership('VIP'),
			membership('Debtors'),
		]);

		expect(wrapper.find('.contact-groups-cell__value').text()).toBe('VIP');
	});

	it('counts the groups besides the shown one', () => {
		const wrapper = mountCell([
			membership('VIP'),
			membership('Debtors'),
			membership('Partners'),
		]);

		expect(wrapper.find('.more-chip').text()).toBe('+2');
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

	it('shows no counter chip for a single group', () => {
		const wrapper = mountCell([
			membership('VIP'),
		]);

		expect(wrapper.find('.contact-groups-cell__value').text()).toBe('VIP');
		expect(wrapper.find('.more-chip').exists()).toBe(false);
		expect(wrapper.find('.tooltip').exists()).toBe(false);
	});

	it('stays empty when the contact has no groups', () => {
		expect(mountCell([]).find('.contact-groups-cell').exists()).toBe(false);
		expect(mountCell().find('.contact-groups-cell').exists()).toBe(false);
	});

	it('skips memberships without a group name', () => {
		const wrapper = mountCell([
			membership(),
			membership('VIP'),
			membership('Debtors'),
		]);

		expect(wrapper.find('.contact-groups-cell__value').text()).toBe('VIP');
		expect(wrapper.find('.more-chip').text()).toBe('+1');
	});
});
