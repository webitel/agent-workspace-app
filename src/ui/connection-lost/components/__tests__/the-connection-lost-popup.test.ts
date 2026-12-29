import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';

import { WebSocketClientEvent } from '../../../../app/api/socket/enums/WebSocketClientEvent.enum';
import { WebSocketConnectionState } from '../../../../app/api/socket/enums/WebSocketConnectionState.enum';
import TheConnectionLostPopup from '../the-connection-lost-popup.vue';

let state = ref<WebSocketConnectionState>(WebSocketConnectionState.Connected);
let onReconnectFailed: () => void = () => {};

vi.mock('../../../../app/api/socket/composables/useWebSocketClient', () => ({
	useWebSocketClient: () => ({
		state,
		on: (event: string, callback: () => void) => {
			if (event === WebSocketClientEvent.ReconnectFailed)
				onReconnectFailed = callback;
		},
	}),
}));

const sound = vi.hoisted(() => ({
	preload: vi.fn(async () => {}),
	play: vi.fn(async () => {}),
	stop: vi.fn(),
}));
vi.mock('../../../sound/utils/createSound', () => ({
	createSound: () => sound,
}));

const mountPopup = () => {
	const wrapper = mount(TheConnectionLostPopup, {
		global: {
			stubs: {
				'wt-popup': {
					template:
						'<div class="popup"><slot name="title" /><slot name="main" /><slot name="actions" /></div>',
				},
				'wt-button': {
					template: '<button><slot /></button>',
				},
			},
		},
	});
	const isShown = () => wrapper.find('.popup').exists();
	const closeByHand = () =>
		wrapper
			.findAll('button')
			.find((button) => button.text() === 'reusable.close')
			?.trigger('click');
	return {
		isShown,
		closeByHand,
	};
};

async function setState(value: WebSocketConnectionState) {
	state.value = value;
	await nextTick();
}

describe('the-connection-lost-popup', () => {
	beforeEach(() => {
		state = ref(WebSocketConnectionState.Connected);
		localStorage.clear();
		vi.clearAllMocks();
	});

	it('is shown while the socket is down and goes once the connection is back', async () => {
		const { isShown } = mountPopup();
		expect(isShown()).toBe(false);

		await setState(WebSocketConnectionState.Reconnecting);
		expect(isShown()).toBe(true);

		await setState(WebSocketConnectionState.Connected);
		expect(isShown()).toBe(false);
	});

	it('comes back after the agent closed it when the next attempt fails', async () => {
		const { isShown, closeByHand } = mountPopup();
		await setState(WebSocketConnectionState.Reconnecting);
		await closeByHand();
		expect(isShown()).toBe(false);

		onReconnectFailed();
		await nextTick();

		expect(isShown()).toBe(true);
	});

	it('plays the sound while shown for a user who turned it on', async () => {
		localStorage.setItem('settings/socketCloseSound', 'true');
		mountPopup();
		expect(sound.play).not.toHaveBeenCalled();

		await setState(WebSocketConnectionState.Reconnecting);
		expect(sound.play).toHaveBeenCalledTimes(1);

		sound.stop.mockClear();
		await setState(WebSocketConnectionState.Connected);
		expect(sound.stop).toHaveBeenCalledTimes(1);
	});

	it('is silent for a user who did not turn the sound on', async () => {
		const { isShown } = mountPopup();

		await setState(WebSocketConnectionState.Reconnecting);

		expect(isShown()).toBe(true);
		expect(sound.play).not.toHaveBeenCalled();
	});
});
