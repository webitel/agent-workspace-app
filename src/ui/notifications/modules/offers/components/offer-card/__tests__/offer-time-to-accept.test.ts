import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import OfferTimeToAccept from '../offer-time-to-accept.vue';

const secondsAgo = (seconds: number) => Date.now() - seconds * 1000;

describe('offer-time-to-accept', () => {
	// a countdown to a deadline that does not exist would read as fact
	it('renders nothing without an accept deadline', () => {
		const wrapper = mount(OfferTimeToAccept, {
			props: {
				offeredAt: secondsAgo(5),
			},
		});

		expect(wrapper.find('.offer-time-to-accept').exists()).toBe(false);
	});

	it('shows the time left to accept', () => {
		const wrapper = mount(OfferTimeToAccept, {
			props: {
				offeredAt: secondsAgo(8),
				acceptTimeoutSec: 30,
			},
		});

		expect(wrapper.text()).toContain('ui.notifications.offer.timeToAccept');
		expect(wrapper.text()).toContain('00:22');
	});

	it('fills the line by the share of the timeout passed', () => {
		const wrapper = mount(OfferTimeToAccept, {
			props: {
				offeredAt: secondsAgo(50),
				acceptTimeoutSec: 100,
			},
		});

		const fill = wrapper.find('.offer-time-to-accept__fill');
		expect(fill.attributes('style')).toContain('width: 50%');
		expect(fill.classes()).toContain('offer-time-to-accept__fill--medium');
	});
});
