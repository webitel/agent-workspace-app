import { createTestingPinia } from '@pinia/testing';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import WebitelUI from '@webitel/ui-sdk';
import { eventBus } from '@webitel/ui-sdk/scripts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import type { Call } from 'webitel-sdk';

import { useCallsStore } from '../../../../features/calls/store/calls';
import { useCallTransferPopupStore } from '../../../call/modules/transfer/store/callTransferPopup';
import { useHotkey } from '../../../hotkeys/composables/useHotkey';
import { HotkeyAction } from '../../../hotkeys/enums/HotkeyAction.enum';
import { useNumpadStore } from '../../../numpad/store/numpad';
import { useTaskDockStore } from '../../store/task-dock';
import TaskDockCallLane from '../task-dock-call-lane.vue';

// a lane left mounted would stay subscribed to the hotkeys of the next test
enableAutoUnmount(afterEach);

// not bubbling: the hotkeys listen in the capture phase, and the sounds'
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

const calls = ref<Call[]>([]);
const push = vi.fn();

vi.mock('vue-router', () => ({
	useRouter: () => ({
		push,
	}),
}));

vi.mock('../../../../app/api/socket/composables/useWebSocketClient', () => ({
	useWebSocketClient: () => ({
		calls,
		getClient: () => ({}),
	}),
}));

/**
 * @author Oleksandr Palonnyi
 * the lane mounts the numpad panel, which reaches the calls store and its
 * `app/locale/i18n` singleton, so the singleton is replaced here rather than
 * `createI18n` being stubbed for every suite in `test/setup.ts`
 * [WTEL-WS-13](https://webitel.atlassian.net/browse/WTEL-WS-13)
 */
// the calls store takes the agent to a call's window; the app's routes would
// pull every page in
vi.mock('../../../../app/router', () => ({
	router: null,
}));

vi.mock('../../../../app/locale/i18n', () => ({
	default: {
		global: {
			t: (key: string) => key,
		},
	},
}));

const buildCall = (overrides: Partial<Call> = {}): Call =>
	({
		id: 'call-1',
		displayName: 'Emily Johnson',
		displayNumber: '+12023417842',
		hideContact: false,
		hideNumber: false,
		queue: null,
		answeredAt: Date.now(),
		hangupAt: 0,
		isHold: false,
		muted: false,
		...overrides,
	}) as unknown as Call;

function mountCallLane() {
	return mount(TaskDockCallLane, {
		global: {
			plugins: [
				createTestingPinia({
					stubActions: false,
				}),
				[
					WebitelUI,
					{
						eventBus,
					},
				],
			],
		},
	});
}

describe('task-dock-call-lane', () => {
	beforeEach(() => {
		calls.value = [];
		push.mockClear();
	});

	it('shows a tray entry for each active call and none for a call still ringing', () => {
		calls.value = [
			buildCall({
				id: 'call-1',
			}),
			buildCall({
				id: 'call-2',
			}),
			buildCall({
				id: 'ringing',
				answeredAt: 0,
			}),
		];

		const wrapper = mountCallLane();

		expect(wrapper.findAll('.active-call-tray-entry')).toHaveLength(2);
	});

	it('expands the tray entry that is clicked and collapses it on the next click', async () => {
		calls.value = [
			buildCall(),
		];
		const wrapper = mountCallLane();
		const store = useTaskDockStore();

		await wrapper.find('.floating-call-widget').trigger('click');
		expect(store.expandedCallId).toBe('call-1');
		expect(wrapper.find('.call-dock').exists()).toBe(true);

		await wrapper.find('.floating-call-widget').trigger('click');
		expect(store.expandedCallId).toBeNull();
	});

	describe('expanded dock actions', () => {
		const expandDock = async (wrapper: ReturnType<typeof mountCallLane>) => {
			await wrapper.find('.floating-call-widget').trigger('click');
		};

		const findAction = (
			wrapper: ReturnType<typeof mountCallLane>,
			name: string,
		) => wrapper.find(`[aria-label="ui.call.activeCall.actions.${name}"]`);

		it('toggles hold on the call', async () => {
			const call = buildCall({
				allowHold: true,
				toggleHold: vi.fn(),
			} as Partial<Call>);
			calls.value = [
				call,
			];
			const wrapper = mountCallLane();
			await expandDock(wrapper);

			await findAction(wrapper, 'hold').trigger('click');

			expect(call.toggleHold).toHaveBeenCalledTimes(1);
		});

		describe('bridge action', () => {
			const expandDockAt = async (
				wrapper: ReturnType<typeof mountCallLane>,
				index: number,
			) => {
				await wrapper.findAll('.floating-call-widget')[index].trigger('click');
			};

			it('is hidden while there is a single call', async () => {
				calls.value = [
					buildCall(),
				];
				const wrapper = mountCallLane();
				await expandDock(wrapper);

				expect(findAction(wrapper, 'bridge').exists()).toBe(false);
			});

			it('is offered on the live call while another call is held', async () => {
				calls.value = [
					buildCall({
						id: 'live',
					}),
					buildCall({
						id: 'held',
						isHold: true,
					}),
				];
				const wrapper = mountCallLane();
				await expandDockAt(wrapper, 0);

				expect(findAction(wrapper, 'bridge').exists()).toBe(true);
			});

			it('is not offered on the held call', async () => {
				calls.value = [
					buildCall({
						id: 'live',
					}),
					buildCall({
						id: 'held',
						isHold: true,
					}),
				];
				const wrapper = mountCallLane();
				await expandDockAt(wrapper, 1);

				expect(findAction(wrapper, 'bridge').exists()).toBe(false);
			});
		});

		it('hangs up the call and collapses the dock', async () => {
			const call = buildCall({
				allowHangup: true,
				hangup: vi.fn(),
			} as Partial<Call>);
			calls.value = [
				call,
			];
			const wrapper = mountCallLane();
			const store = useTaskDockStore();
			await expandDock(wrapper);

			await findAction(wrapper, 'hangup').trigger('click');

			expect(call.hangup).toHaveBeenCalledTimes(1);
			expect(store.expandedCallId).toBeNull();
		});

		it('sends the digit of a numpad key on the call', async () => {
			const call = buildCall({
				allowDtmf: true,
				sendDTMF: vi.fn(),
			} as Partial<Call>);
			calls.value = [
				call,
			];
			const wrapper = mountCallLane();
			await expandDock(wrapper);
			await findAction(wrapper, 'numpad').trigger('click');

			const key = wrapper
				.findAll('.numpad-keys__key')
				.find((candidate) => candidate.text() === '5');
			await key?.trigger('click');

			expect(call.sendDTMF).toHaveBeenCalledWith('5');
		});
	});

	describe('call windows', () => {
		const inPostProcessing = () =>
			buildCall({
				id: 'ended',
				hangupAt: Date.now(),
				task: {
					id: 7,
					state: 'processing',
					processingTimeoutAt: Date.now() + 65_500,
				},
			} as Partial<Call>);

		it('keeps an ended call in post-processing as a hung-up card with its time left and no actions', () => {
			calls.value = [
				inPostProcessing(),
			];

			const wrapper = mountCallLane();
			const bar = wrapper.find('.post-processing-call-bar');

			expect(bar.exists()).toBe(true);
			expect(bar.find('.call-dock__status').text()).toContain(
				'ui.call.activeCall.hungUp',
			);
			expect(bar.find('.call-dock__status').text()).toContain('01:05');
			expect(
				bar.find('[aria-label="ui.call.activeCall.actions.hangup"]').exists(),
			).toBe(false);
		});

		it('leaves out an ended call that has no task left', () => {
			calls.value = [
				buildCall({
					hangupAt: Date.now(),
				}),
			];

			const wrapper = mountCallLane();

			expect(wrapper.find('.post-processing-call-bar').exists()).toBe(false);
		});

		it('leads from the post-processing card back to its Call window', async () => {
			calls.value = [
				inPostProcessing(),
			];
			const wrapper = mountCallLane();

			await wrapper
				.find(
					'.post-processing-call-bar [aria-label="ui.call.activeCall.actions.openFullView"]',
				)
				.trigger('click');

			expect(push).toHaveBeenCalledWith({
				name: 'call-window',
				params: {
					callId: 'ended',
				},
			});
		});

		it('opens the Call window from the open-full-view button of an active call', async () => {
			calls.value = [
				buildCall(),
			];
			const wrapper = mountCallLane();

			await wrapper
				.find(
					'.floating-call-widget [aria-label="ui.call.activeCall.actions.openFullView"]',
				)
				.trigger('click');

			expect(push).toHaveBeenCalledTimes(1);
			expect(push).toHaveBeenCalledWith({
				name: 'call-window',
				params: {
					callId: 'call-1',
				},
			});
		});
	});

	it('shows the numpad only once the numpad store is opened', async () => {
		const wrapper = mountCallLane();
		const numpadStore = useNumpadStore();

		expect(wrapper.find('.the-numpad-panel').exists()).toBe(false);

		numpadStore.open();
		await wrapper.vm.$nextTick();

		expect(wrapper.find('.the-numpad-panel').exists()).toBe(true);
	});

	describe('expanding a pill beside the numpad panel (WS-201)', () => {
		beforeEach(() => {
			calls.value = [
				buildCall(),
			];
		});

		it('closes the numpad and collapses the outbound call cards when the agent expands the pill', async () => {
			const wrapper = mountCallLane();
			const numpadStore = useNumpadStore();
			numpadStore.open();

			await wrapper.find('.floating-call-widget').trigger('click');

			expect(numpadStore.isOpen).toBe(false);
			expect(numpadStore.collapseOutboundCallCards).toHaveBeenCalledOnce();
		});

		it('leaves the numpad and the cards alone when the agent collapses the pill', async () => {
			const wrapper = mountCallLane();
			const numpadStore = useNumpadStore();
			useTaskDockStore().setCallExpanded('call-1', true);
			await wrapper.vm.$nextTick();
			numpadStore.open();

			await wrapper.find('.floating-call-widget').trigger('click');

			expect(numpadStore.isOpen).toBe(true);
			expect(numpadStore.collapseOutboundCallCards).not.toHaveBeenCalled();
		});

		it('keeps the numpad open when the pill expands by itself', async () => {
			const wrapper = mountCallLane();
			const numpadStore = useNumpadStore();
			numpadStore.open();
			expect(wrapper.find('.call-dock').exists()).toBe(false);

			useTaskDockStore().setCallExpanded('call-1', true);
			await wrapper.vm.$nextTick();

			expect(wrapper.find('.call-dock').exists()).toBe(true);
			expect(numpadStore.isOpen).toBe(true);
			expect(numpadStore.collapseOutboundCallCards).not.toHaveBeenCalled();
		});
	});

	describe("hotkeys on the dock's call (WS-164)", () => {
		const heldAndLive = () => [
			buildCall({
				id: 'held',
				isHold: true,
			}),
			buildCall({
				id: 'live',
				allowTransfer: true,
			} as Partial<Call>),
		];

		const spyOnCalls = () => {
			const store = useCallsStore();
			return {
				hangup: vi.spyOn(store, 'hangup').mockResolvedValue(undefined),
				toggleMute: vi.spyOn(store, 'toggleMute').mockResolvedValue(undefined),
				toggleHold: vi.spyOn(store, 'toggleHold').mockResolvedValue(undefined),
			};
		};

		it('ends, mutes and holds the live call, not the held one', () => {
			calls.value = heldAndLive();
			mountCallLane();
			const { hangup, toggleMute, toggleHold } = spyOnCalls();

			pressAlt('KeyM');
			pressAlt('KeyH');
			pressAlt('KeyE');

			expect(toggleMute).toHaveBeenCalledExactlyOnceWith('live');
			expect(toggleHold).toHaveBeenCalledExactlyOnceWith('live');
			expect(hangup).toHaveBeenCalledExactlyOnceWith('live');
		});

		it('opens the transfer popup for the live call on Alt+T and closes it on the next', () => {
			calls.value = heldAndLive();
			mountCallLane();
			const popup = useCallTransferPopupStore();

			pressAlt('KeyT');
			expect(popup.transferCallId).toBe('live');

			pressAlt('KeyT');
			expect(popup.isOpenTransferPopup).toBe(false);
		});

		it('acts on the only call on hold when none is live', () => {
			calls.value = [
				buildCall({
					id: 'held',
					isHold: true,
					allowTransfer: true,
				} as Partial<Call>),
			];
			mountCallLane();
			const { hangup, toggleMute, toggleHold } = spyOnCalls();

			const popup = useCallTransferPopupStore();

			pressAlt('KeyM');
			pressAlt('KeyH');
			pressAlt('KeyT');
			expect(popup.transferCallId).toBe('held');
			// closed before it renders: the popup's tables are not mounted here
			pressAlt('KeyT');
			pressAlt('KeyE');

			expect(toggleMute).toHaveBeenCalledExactlyOnceWith('held');
			expect(toggleHold).toHaveBeenCalledExactlyOnceWith('held');
			expect(hangup).toHaveBeenCalledExactlyOnceWith('held');
		});

		it('does nothing with several calls on hold and none live', () => {
			calls.value = [
				buildCall({
					id: 'held-1',
					isHold: true,
				}),
				buildCall({
					id: 'held-2',
					isHold: true,
				}),
			];
			mountCallLane();
			const { hangup, toggleHold } = spyOnCalls();

			pressAlt('KeyH');
			pressAlt('KeyE');

			expect(toggleHold).not.toHaveBeenCalled();
			expect(hangup).not.toHaveBeenCalled();
		});

		it('does nothing with a call that is still ringing', () => {
			calls.value = [
				buildCall({
					id: 'ringing',
					answeredAt: 0,
				}),
			];
			mountCallLane();
			const { hangup } = spyOnCalls();

			pressAlt('KeyE');

			expect(hangup).not.toHaveBeenCalled();
		});

		it('gives way to a window that took the hotkey, even one mounted first', () => {
			const fromWindow = vi.fn();
			mount(
				defineComponent({
					setup() {
						useHotkey(HotkeyAction.End, fromWindow);
						return () => h('div');
					},
				}),
			);
			calls.value = heldAndLive();
			mountCallLane();
			const { hangup } = spyOnCalls();

			pressAlt('KeyE');

			expect(fromWindow).toHaveBeenCalledOnce();
			expect(hangup).not.toHaveBeenCalled();
		});
	});
});
