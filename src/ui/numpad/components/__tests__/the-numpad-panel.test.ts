import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import WebitelUI from '@webitel/ui-sdk';
import { eventBus } from '@webitel/ui-sdk/scripts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';

import { OutboundCallStatus } from '../../../../features/calls/enums/OutboundCallStatus.enum';
import type { OutboundCallAttemptView } from '../../../../features/calls/types/OutboundCallAttempt.types';
import { useNumpadStore } from '../../store/numpad';
import TheNumpadPanel from '../the-numpad-panel.vue';

/**
 * @author Oleksandr Palonnyi
 * The outbound call attempts store is replaced by its public surface: its behaviour is
 * covered by its own suite, here only what the panel shows and forwards
 * [WTEL-WS-13](https://webitel.atlassian.net/browse/WTEL-WS-13)
 */
const outboundCallAttemptsStore = reactive({
	attempts: [] as OutboundCallAttemptView[],
	start: vi.fn(),
	retry: vi.fn(),
	hangup: vi.fn(),
	toggleMute: vi.fn(),
	clearAttempt: vi.fn(),
});

vi.mock('../../../../features/calls/store/outboundCallAttempts', () => ({
	useOutboundCallAttemptsStore: () => outboundCallAttemptsStore,
}));

function mountPanel() {
	return mount(TheNumpadPanel, {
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

function buildAttempt(
	id: string,
	status: OutboundCallStatus,
	overrides: Partial<OutboundCallAttemptView> = {},
): OutboundCallAttemptView {
	return {
		id,
		destination: '0671234567',
		placedCall: null,
		status,
		preview: {
			number: '0671234567',
		},
		isMuted: false,
		...overrides,
	};
}

function showOutboundCalls(...attempts: OutboundCallAttemptView[]) {
	outboundCallAttemptsStore.attempts = attempts;
}

function findOutboundCards(wrapper: ReturnType<typeof mountPanel>) {
	return wrapper.findAllComponents({
		name: 'OutboundCallCard',
	});
}

async function placeCallFromNumpad(
	wrapper: ReturnType<typeof mountPanel>,
	destination: string,
) {
	useNumpadStore().open();
	await nextTick();

	await wrapper.find('input').setValue(destination);
	await wrapper
		.findAll('button')
		.find((button) => button.text() === 'ui.numpad.call')
		?.trigger('click');
}

describe('the-numpad-panel', () => {
	beforeEach(() => {
		outboundCallAttemptsStore.attempts = [];
		for (const action of [
			outboundCallAttemptsStore.start,
			outboundCallAttemptsStore.retry,
			outboundCallAttemptsStore.hangup,
			outboundCallAttemptsStore.toggleMute,
			outboundCallAttemptsStore.clearAttempt,
		]) {
			action.mockClear();
		}
	});

	it('is hidden while there is nothing to dial or follow', () => {
		const wrapper = mountPanel();

		expect(wrapper.find('.the-numpad-panel').exists()).toBe(false);
	});

	it('shows the numpad once opened', async () => {
		const wrapper = mountPanel();

		useNumpadStore().open();
		await nextTick();

		expect(
			wrapper
				.findComponent({
					name: 'TheNumpad',
				})
				.exists(),
		).toBe(true);
	});

	it('opens the numpad with an empty number field', async () => {
		const wrapper = mountPanel();

		useNumpadStore().open();
		await nextTick();

		expect(wrapper.find('input').element.value).toBe('');
	});

	it('dials the entered number when a call is placed', async () => {
		const wrapper = mountPanel();

		await placeCallFromNumpad(wrapper, '0671234567');

		expect(outboundCallAttemptsStore.start).toHaveBeenCalledWith('0671234567');
	});

	it('closes the numpad once a call is placed', async () => {
		const wrapper = mountPanel();

		await placeCallFromNumpad(wrapper, '123');

		expect(useNumpadStore().close).toHaveBeenCalled();
	});

	it.each([
		OutboundCallStatus.Dialing,
		OutboundCallStatus.Ringing,
	])('shows the ringing card while %s', async (status) => {
		const wrapper = mountPanel();

		showOutboundCalls(buildAttempt('a1', status));
		await nextTick();

		expect(findOutboundCards(wrapper)[0].props('status')).toBe(status);
	});

	it('shows the no answer card after an unanswered call', async () => {
		const wrapper = mountPanel();

		showOutboundCalls(buildAttempt('a1', OutboundCallStatus.NoAnswer));
		await nextTick();

		expect(findOutboundCards(wrapper)[0].props('status')).toBe(
			OutboundCallStatus.NoAnswer,
		);
	});

	it('leaves an answered call to the active call window', async () => {
		const wrapper = mountPanel();

		showOutboundCalls(buildAttempt('a1', OutboundCallStatus.Answered));
		await nextTick();

		expect(wrapper.find('.the-numpad-panel').exists()).toBe(false);
	});

	it('shows one card per attempt', async () => {
		const wrapper = mountPanel();

		showOutboundCalls(
			buildAttempt('a1', OutboundCallStatus.Ringing),
			buildAttempt('a2', OutboundCallStatus.NoAnswer),
		);
		await nextTick();

		expect(findOutboundCards(wrapper)).toHaveLength(2);
	});

	it('keeps the numpad open beside the cards', async () => {
		const wrapper = mountPanel();
		showOutboundCalls(buildAttempt('a1', OutboundCallStatus.Ringing));

		useNumpadStore().open();
		await nextTick();

		expect(
			wrapper
				.findComponent({
					name: 'TheNumpad',
				})
				.exists(),
		).toBe(true);
		expect(findOutboundCards(wrapper)).toHaveLength(1);
	});

	it('allows mute only once the call exists', async () => {
		const wrapper = mountPanel();
		showOutboundCalls(buildAttempt('a1', OutboundCallStatus.Dialing));
		await nextTick();

		expect(findOutboundCards(wrapper)[0].props('canToggleMute')).toBe(false);

		showOutboundCalls(
			buildAttempt('a1', OutboundCallStatus.Ringing, {
				placedCall: {} as OutboundCallAttemptView['placedCall'],
			}),
		);
		await nextTick();

		expect(findOutboundCards(wrapper)[0].props('canToggleMute')).toBe(true);
	});

	it('goes back to an empty dialpad', async () => {
		const wrapper = mountPanel();
		const numpadStore = useNumpadStore();
		showOutboundCalls(buildAttempt('a1', OutboundCallStatus.NoAnswer));
		await nextTick();

		findOutboundCards(wrapper)[0].vm.$emit('backToDialpad');

		expect(outboundCallAttemptsStore.clearAttempt).toHaveBeenCalledWith('a1');
		expect(numpadStore.open).toHaveBeenCalledWith();
	});

	it('leaves out the cards collapsed in the numpad store (WS-201)', async () => {
		const wrapper = mountPanel();
		showOutboundCalls(buildAttempt('a1', OutboundCallStatus.Ringing));
		await nextTick();

		useNumpadStore().collapseOutboundCallCards();
		await nextTick();

		expect(wrapper.find('.the-numpad-panel').exists()).toBe(false);

		useNumpadStore().expandOutboundCallCards();
		await nextTick();

		expect(findOutboundCards(wrapper)).toHaveLength(1);
	});

	it('clears the attempt of the card that was closed', async () => {
		const wrapper = mountPanel();
		showOutboundCalls(buildAttempt('a1', OutboundCallStatus.NoAnswer));
		await nextTick();

		findOutboundCards(wrapper)[0].vm.$emit('close');

		expect(outboundCallAttemptsStore.clearAttempt).toHaveBeenCalledWith('a1');
	});

	it('forwards retry, hang up and mute with the id of their own attempt', async () => {
		const wrapper = mountPanel();
		showOutboundCalls(
			buildAttempt('a1', OutboundCallStatus.Ringing),
			buildAttempt('a2', OutboundCallStatus.Ringing),
		);
		await nextTick();
		const secondCard = findOutboundCards(wrapper)[1];

		secondCard.vm.$emit('retry');
		secondCard.vm.$emit('hangup');
		secondCard.vm.$emit('toggleMute');

		expect(outboundCallAttemptsStore.retry).toHaveBeenCalledWith('a2');
		expect(outboundCallAttemptsStore.hangup).toHaveBeenCalledWith('a2');
		expect(outboundCallAttemptsStore.toggleMute).toHaveBeenCalledWith('a2');
	});
});
