import { mount } from '@vue/test-utils';
import { ComponentSize } from '@webitel/ui-sdk/enums';
import { describe, expect, it } from 'vitest';

import OfferSourceLine from '../offer-source-line.vue';

const source = {
	label: 'Queue',
	value: 'Support',
};

// the app registers wt-icon globally; the line relies on that one
const stubs = {
	'wt-icon': {
		name: 'WtIcon',
		props: [
			'icon',
			'size',
		],
		template: '<i class="icon" />',
	},
};

describe('offer-source-line', () => {
	it('renders the source as `label: value`', () => {
		const wrapper = mount(OfferSourceLine, {
			props: {
				source,
			},
		});

		expect(wrapper.text().replace(/\s+/g, ' ').trim()).toBe('Queue: Support');
	});

	// the line ellipsises, so the full value has to stay reachable on hover
	it('exposes the untruncated value as a title', () => {
		const wrapper = mount(OfferSourceLine, {
			props: {
				source,
			},
		});

		expect(wrapper.attributes('title')).toBe('Support');
	});

	it('draws no icon for a source without one', () => {
		const wrapper = mount(OfferSourceLine, {
			props: {
				source,
			},
			global: {
				stubs,
			},
		});

		expect(
			wrapper
				.findComponent({
					name: 'WtIcon',
				})
				.exists(),
		).toBe(false);
	});

	// the gateway's logo is 16px in DES-727
	it("draws the source's icon at the small size", () => {
		const wrapper = mount(OfferSourceLine, {
			props: {
				source: {
					...source,
					icon: 'telegram-bot',
				},
			},
			global: {
				stubs,
			},
		});

		expect(
			wrapper
				.findComponent({
					name: 'WtIcon',
				})
				.props(),
		).toEqual({
			icon: 'telegram-bot',
			size: ComponentSize.SM,
		});
	});
});
