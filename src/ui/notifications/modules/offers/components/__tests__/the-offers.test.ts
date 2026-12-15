import { createTestingPinia } from '@pinia/testing';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

vi.mock('../../../../../../app/locale/i18n', () => ({
	default: {
		global: {
			t: (key: string) => key,
		},
	},
}));

import { useHotkey } from '../../../../../hotkeys/composables/useHotkey';
import { HotkeyAction } from '../../../../../hotkeys/enums/HotkeyAction.enum';
import { useOffersStore } from '../../store/offers';
import type { Offer } from '../../types/Offer.types';
import TheOffers from '../the-offers.vue';

// a component left mounted would stay subscribed to the hotkeys of the next test
enableAutoUnmount(afterEach);

// not bubbling: the hotkeys listen in the capture phase, and the offer sounds'
// unlock-on-first-key listener, which jsdom has no AudioContext for, does not
const pressAltA = () => {
	const event = new KeyboardEvent('keydown', {
		code: 'KeyA',
		altKey: true,
		cancelable: true,
	});
	document.body.dispatchEvent(event);
	return event;
};

const offer = (id: string, overrides: Partial<Offer> = {}) =>
	({
		id,
		content: {},
		...overrides,
	}) as Offer;

const mountOffers = (offers: Offer[]) => {
	const wrapper = mount(TheOffers, {
		global: {
			plugins: [
				createTestingPinia({
					createSpy: vi.fn,
				}),
			],
			stubs: {
				OfferCard: true,
			},
		},
	});
	const store = useOffersStore();
	store.offers = offers;
	return {
		wrapper,
		store,
	};
};

describe('the-offers, Alt+A (WS-164)', () => {
	it('accepts the oldest offer in the corner', () => {
		const { store } = mountOffers([
			offer('first'),
			offer('second'),
		]);

		pressAltA();

		expect(store.accept).toHaveBeenCalledExactlyOnceWith('first');
	});

	it('skips an offer whose card is hidden while its window is open', () => {
		const { store } = mountOffers([
			offer('first', {
				isHidden: () => true,
			}),
			offer('second'),
		]);

		pressAltA();

		expect(store.accept).toHaveBeenCalledExactlyOnceWith('second');
	});

	it('does nothing with no offer', () => {
		const { store } = mountOffers([]);

		pressAltA();

		expect(store.accept).not.toHaveBeenCalled();
	});

	it("gives way to an open offer's window", () => {
		const { store } = mountOffers([
			offer('first'),
		]);
		const fromWindow = vi.fn();
		mount(
			defineComponent({
				setup() {
					useHotkey(HotkeyAction.Accept, fromWindow);
					return () => h('div');
				},
			}),
		);

		pressAltA();

		expect(fromWindow).toHaveBeenCalledOnce();
		expect(store.accept).not.toHaveBeenCalled();
	});
});
