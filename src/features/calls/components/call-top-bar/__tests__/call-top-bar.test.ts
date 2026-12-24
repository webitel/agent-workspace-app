import { createTestingPinia } from '@pinia/testing';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';
import type { Call } from 'webitel-sdk';

// the processing composables load ui-sdk, which builds its own i18n instance
vi.mock('vue-i18n', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	useI18n: () => ({
		t: (key: string) => key,
	}),
}));

// the shared i18n instance can't be constructed under the global vue-i18n mock
// the calls store takes the agent to a call's window; the app's routes would
// pull every page in
vi.mock('../../../../../app/router', () => ({
	router: null,
}));

vi.mock('../../../../../app/locale/i18n', () => ({
	default: {
		global: {
			t: (key: string) => key,
		},
	},
}));

import { useCallTransferPopupStore } from '../../../../../ui/call/modules/transfer/store/callTransferPopup';
import { useOffersStore } from '../../../../../ui/notifications/modules/offers/store/offers';
import type { Offer } from '../../../../../ui/notifications/modules/offers/types/Offer.types';
import { useCallsStore } from '../../../store/calls';
import CallTopBar from '../call-top-bar.vue';

// a bar left mounted would stay subscribed to the hotkeys of the next test
enableAutoUnmount(afterEach);

// not bubbling: the hotkeys listen in the capture phase, and the offer sounds'
// unlock-on-first-key listener, which jsdom has no AudioContext for, does not
const pressAlt = (code: string) => {
	const event = new KeyboardEvent('keydown', {
		code,
		altKey: true,
		cancelable: true,
	});
	document.body.dispatchEvent(event);
	return event;
};

let nextTaskId = 1;

const makeTask = (overrides: Record<string, unknown> = {}) =>
	reactive({
		id: nextTaskId++,
		state: 'bridged',
		hasForm: false,
		form: null,
		...overrides,
	});

const buildCall = (overrides: Record<string, unknown> = {}): Call =>
	reactive({
		id: 'call-1',
		displayName: 'Emily Johnson',
		displayNumber: '+12023417842',
		hideContact: false,
		hideNumber: false,
		queue: {
			queue_name: 'Sales',
		},
		answeredAt: 1,
		hangupAt: 0,
		isHold: false,
		muted: false,
		task: null,
		...overrides,
	}) as unknown as Call;

const stubs = {
	'wt-icon': true,
	'wt-copy-action': {
		props: [
			'value',
		],
		template: '<button class="copy-action" :data-value="value" />',
	},
	CallTopBarActions: {
		props: [
			'call',
		],
		emits: [
			'transfer',
		],
		template:
			'<div class="actions-stub"><button class="transfer" @click="$emit(\'transfer\')" /></div>',
	},
	TaskTopBarOfferActions: {
		props: [
			'pending',
		],
		emits: [
			'accept',
			'decline',
		],
		template:
			'<div class="offer-actions-stub"><button class="accept" @click="$emit(\'accept\')" /><button class="decline" @click="$emit(\'decline\')" /></div>',
	},
	PostProcessingTimer: {
		props: [
			'task',
		],
		template: '<div class="timer-stub" />',
	},
};

const mountBar = (call: Call) =>
	mount(CallTopBar, {
		props: {
			call,
		},
		global: {
			plugins: [
				createTestingPinia({
					stubActions: false,
					createSpy: vi.fn,
				}),
			],
			stubs,
		},
	});

describe('call-top-bar', () => {
	it('leads with the number and names the queue (AC_13.01.01)', () => {
		const text = mountBar(buildCall()).text();

		expect(text).toContain('+12023417842');
		expect(text).toContain('objects.queue.queue');
		expect(text).toContain('Sales');
	});

	it('leads with the number even when the contact is identified', () => {
		expect(mountBar(buildCall()).text()).not.toContain('Emily Johnson');
	});

	it('names an unknown caller when there is no number', () => {
		const text = mountBar(
			buildCall({
				displayNumber: '',
			}),
		).text();

		expect(text).toContain('ui.reusable.unknownContact');
		expect(text).not.toContain('Emily Johnson');
	});

	it('masks the number when the platform hides it', () => {
		expect(
			mountBar(
				buildCall({
					hideNumber: true,
				}),
			).text(),
		).toContain('*****842');
	});

	it('copies the number (AC_13.01.02)', () => {
		expect(
			mountBar(buildCall()).find('.copy-action').attributes('data-value'),
		).toBe('+12023417842');
	});

	it('offers no copy when the number is hidden or absent', () => {
		const hidden = mountBar(
			buildCall({
				hideNumber: true,
			}),
		);
		const absent = mountBar(
			buildCall({
				displayNumber: '',
			}),
		);

		expect(hidden.find('.copy-action').exists()).toBe(false);
		expect(absent.find('.copy-action').exists()).toBe(false);
	});

	it('passes on the request to transfer the call', async () => {
		const bar = mountBar(buildCall());

		await bar.find('.transfer').trigger('click');

		expect(bar.emitted('transfer')).toHaveLength(1);
	});

	it('offers the call actions while connected, without a timer', () => {
		const bar = mountBar(buildCall());

		expect(bar.find('.actions-stub').exists()).toBe(true);
		expect(bar.find('.timer-stub').exists()).toBe(false);
	});

	it('keeps the call actions when a form lands mid-call', () => {
		const bar = mountBar(
			buildCall({
				task: makeTask({
					state: 'bridged',
					hasForm: true,
				}),
			}),
		);

		expect(bar.find('.actions-stub').exists()).toBe(true);
		expect(bar.find('.timer-stub').exists()).toBe(false);
	});

	it('swaps the actions for the post-processing timer once hung up (AC_13.01.10)', () => {
		const bar = mountBar(
			buildCall({
				hangupAt: 2,
				task: makeTask({
					state: 'processing',
				}),
			}),
		);

		expect(bar.find('.actions-stub').exists()).toBe(false);
		expect(bar.find('.timer-stub').exists()).toBe(true);
	});

	describe('while the call is offered (AC_13.08.01)', () => {
		const buildOffered = () =>
			buildCall({
				answeredAt: 0,
			});

		const mountOfferedBar = async (call: Call = buildOffered()) => {
			const bar = mountBar(call);
			useOffersStore().offers = [
				{
					id: call.id,
				} as Offer,
			];
			await nextTick();
			return bar;
		};

		it('offers accept and decline instead of the call actions', async () => {
			const bar = await mountOfferedBar();

			expect(bar.find('.offer-actions-stub').exists()).toBe(true);
			expect(bar.find('.actions-stub').exists()).toBe(false);
			expect(bar.find('.timer-stub').exists()).toBe(false);
		});

		it('offers nothing to act on for an unanswered call that is not an offer', () => {
			const bar = mountBar(buildOffered());

			expect(bar.find('.offer-actions-stub').exists()).toBe(false);
		});

		it('still leads with the number, its copy and the queue', async () => {
			const bar = await mountOfferedBar();

			expect(bar.text()).toContain('+12023417842');
			expect(bar.text()).toContain('Sales');
			expect(bar.find('.copy-action').attributes('data-value')).toBe(
				'+12023417842',
			);
		});

		it('accepts the offer (AC_13.08.03)', async () => {
			const bar = await mountOfferedBar();
			const offers = useOffersStore();
			const accept = vi.spyOn(offers, 'accept').mockResolvedValue(undefined);

			await bar.find('.accept').trigger('click');

			expect(accept).toHaveBeenCalledWith('call-1');
		});

		it('declines the offer (AC_13.08.04)', async () => {
			const bar = await mountOfferedBar();
			const offers = useOffersStore();
			const decline = vi.spyOn(offers, 'decline').mockResolvedValue(undefined);

			await bar.find('.decline').trigger('click');

			expect(decline).toHaveBeenCalledWith('call-1');
		});

		it('declines the offer on Alt+E, without hanging anything up', async () => {
			await mountOfferedBar();
			const decline = vi
				.spyOn(useOffersStore(), 'decline')
				.mockResolvedValue(undefined);
			const hangup = vi
				.spyOn(useCallsStore(), 'hangup')
				.mockResolvedValue(undefined);

			pressAlt('KeyE');

			expect(decline).toHaveBeenCalledWith('call-1');
			expect(hangup).not.toHaveBeenCalled();
		});

		it('leaves mute, hold and transfer alone', async () => {
			await mountOfferedBar();
			const calls = useCallsStore();
			const toggleMute = vi
				.spyOn(calls, 'toggleMute')
				.mockResolvedValue(undefined);
			const toggleHold = vi
				.spyOn(calls, 'toggleHold')
				.mockResolvedValue(undefined);

			pressAlt('KeyM');
			pressAlt('KeyH');
			pressAlt('KeyT');

			expect(toggleMute).not.toHaveBeenCalled();
			expect(toggleHold).not.toHaveBeenCalled();
			expect(useCallTransferPopupStore().isOpenTransferPopup).toBe(false);
		});
	});

	describe('hotkeys (WS-164)', () => {
		it('hangs up the connected call on Alt+E', () => {
			mountBar(buildCall());
			const hangup = vi
				.spyOn(useCallsStore(), 'hangup')
				.mockResolvedValue(undefined);

			pressAlt('KeyE');

			expect(hangup).toHaveBeenCalledWith('call-1');
		});

		it('toggles mute on Alt+M and hold on Alt+H', () => {
			mountBar(buildCall());
			const calls = useCallsStore();
			const toggleMute = vi
				.spyOn(calls, 'toggleMute')
				.mockResolvedValue(undefined);
			const toggleHold = vi
				.spyOn(calls, 'toggleHold')
				.mockResolvedValue(undefined);

			pressAlt('KeyM');
			pressAlt('KeyH');

			expect(toggleMute).toHaveBeenCalledWith('call-1');
			expect(toggleHold).toHaveBeenCalledWith('call-1');
		});

		it('opens the transfer popup on Alt+T and closes it on the next', () => {
			mountBar(
				buildCall({
					allowTransfer: true,
				}),
			);
			const popup = useCallTransferPopupStore();

			pressAlt('KeyT');
			expect(popup.transferCallId).toBe('call-1');

			pressAlt('KeyT');
			expect(popup.isOpenTransferPopup).toBe(false);
		});

		it('does not open the transfer popup for a call that may not be transferred', () => {
			mountBar(
				buildCall({
					allowTransfer: false,
				}),
			);

			pressAlt('KeyT');

			expect(useCallTransferPopupStore().isOpenTransferPopup).toBe(false);
		});

		it('keeps the press once hung up, with nothing to act on', () => {
			mountBar(
				buildCall({
					hangupAt: 2,
				}),
			);
			const hangup = vi
				.spyOn(useCallsStore(), 'hangup')
				.mockResolvedValue(undefined);

			const event = pressAlt('KeyE');

			expect(hangup).not.toHaveBeenCalled();
			// taken, so it never reaches the live call in the dock
			expect(event.defaultPrevented).toBe(true);
		});
	});

	it('shows neither once hung up with no post-processing to time', () => {
		const bar = mountBar(
			buildCall({
				hangupAt: 2,
			}),
		);

		expect(bar.find('.actions-stub').exists()).toBe(false);
		expect(bar.find('.timer-stub').exists()).toBe(false);
	});
});
