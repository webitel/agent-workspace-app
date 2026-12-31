import { createTestingPinia } from '@pinia/testing';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { WtLoader } from '@webitel/ui-sdk/components';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';

const NOW = 1_000_000;

const endChatMock = vi.fn();
vi.mock('../../../store/chats', () => ({
	useChatsStore: () => ({
		endChat: (...args: unknown[]) => endChatMock(...args),
	}),
}));

// the thread each chat session has read over REST, by thread id
const sessionThreads = new Map<string, unknown>();
// the chats whose session could not read its thread
const failedThreads = new Set<string>();
vi.mock('../../../store/chat-session', () => ({
	useChatSessionStore: (threadId: string) => ({
		thread: sessionThreads.get(threadId) ?? null,
		isLoadFailed: failedThreads.has(threadId),
	}),
}));

const emitMock = vi.fn();
vi.mock('@webitel/ui-sdk/scripts', async (importOriginal) => ({
	...(await importOriginal<object>()),
	eventBus: {
		$emit: (...args: unknown[]) => emitMock(...args),
	},
}));

vi.mock('vue-i18n', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	useI18n: () => ({
		t: (
			key: string,
			params?: {
				count?: number;
			},
		) => (params ? `${key}:${params.count}` : key),
	}),
}));

import { useOffersStore } from '../../../../../ui/notifications/modules/offers/store/offers';
import type { Offer } from '../../../../../ui/notifications/modules/offers/types/Offer.types';
import ChatTopBar from '../chat-top-bar.vue';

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

let nextId = 1;

function makeTask(overrides = {}) {
	return reactive({
		id: nextId++,
		state: 'bridged',
		// the client's id in the messenger, which the bar never shows (WS-239)
		displayNumber: '592951161',
		displayName: 'Client Name',
		queue: {
			id: 1,
			name: 'Support',
		},
		hasForm: false,
		form: null,
		totalProcessingSec: null,
		processingTimeoutAt: null,
		renewalSec: null,
		_processing: null,
		renew: vi.fn(() => Promise.resolve({})),
		...overrides,
	});
}

// a chat whose session has read its thread, with the Telegram client in it
function makeReadTask(overrides = {}) {
	sessionThreads.set('thread-1', {
		members: [
			{
				contact: {
					iss: 'telegram',
					type: 'telegram',
					sub: '592951161',
					username: 'irakuhar',
					name: 'Ira Kuhar',
				},
			},
		],
	});
	return makeTask({
		thread: {
			id: 'thread-1',
		},
		...overrides,
	});
}

const stubs = {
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
	'wt-icon': true,
	'wt-divider': true,
	'wt-avatar': {
		props: [
			'username',
		],
		template: '<i class="avatar">{{ username }}</i>',
	},
	'wt-icon-btn': {
		props: [
			'disabled',
			'icon',
		],
		template: '<button class="icon-btn" :class="icon" :disabled="disabled" />',
	},
	'wt-button': {
		props: [
			'disabled',
			'loading',
			'icon',
		],
		template:
			'<button class="button" :class="icon" :disabled="disabled" :data-loading="loading" />',
	},
	CloseChatPopup: {
		emits: [
			'confirm',
			'close',
		],
		template:
			'<div class="close-chat-popup-stub"><button class="close-chat-popup-confirm" @click="$emit(\'confirm\')" /><button class="close-chat-popup-close" @click="$emit(\'close\')" /></div>',
	},
	ChatTransferPopup: {
		props: [
			'threadId',
		],
		emits: [
			'close',
		],
		template:
			'<div class="transfer-popup-stub" :data-thread-id="threadId"><button class="transfer-popup-close" @click="$emit(\'close\')" /></div>',
	},
};

const transferButton = (wrapper: ReturnType<typeof mountBar>) =>
	wrapper.find('.button.chat-transfer--filled');

const transferPopup = (wrapper: ReturnType<typeof mountBar>) =>
	wrapper.find('.transfer-popup-stub');

const endButton = (wrapper: ReturnType<typeof mountBar>) =>
	wrapper.find('.button.chat-end--filled');

const closeChatPopup = (wrapper: ReturnType<typeof mountBar>) =>
	wrapper.find('.close-chat-popup-stub');

const confirmCloseChat = (wrapper: ReturnType<typeof mountBar>) =>
	wrapper.find('.close-chat-popup-confirm').trigger('click');

const mountBar = (task: ReturnType<typeof makeTask>) =>
	mount(ChatTopBar, {
		props: {
			task: task as never,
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

describe('chat-top-bar', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(NOW);
		endChatMock.mockReset();
		emitMock.mockClear();
		sessionThreads.clear();
		failedThreads.clear();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	// WS-239: the client's messenger username, not the id the task carries
	it('shows who the chat is with and the queue it came from', () => {
		const wrapper = mountBar(makeReadTask());

		expect(wrapper.find('.avatar').text()).toBe('irakuhar');
		expect(wrapper.text()).toContain('irakuhar');
		expect(wrapper.text()).not.toContain('592951161');
		expect(wrapper.text()).toContain('Support');
		expect(wrapper.text()).toContain('objects.queue.queue');
	});

	it('shows a loader for the client until the session has read the thread', () => {
		const wrapper = mountBar(
			makeTask({
				thread: {
					id: 'thread-1',
				},
			}),
		);

		expect(wrapper.findComponent(WtLoader).exists()).toBe(true);
		expect(wrapper.text()).not.toContain('592951161');
	});

	// otherwise the bar would show a loader for good
	it('calls the client unknown when the session could not read the thread', () => {
		failedThreads.add('thread-1');
		const wrapper = mountBar(
			makeTask({
				thread: {
					id: 'thread-1',
				},
			}),
		);

		expect(wrapper.findComponent(WtLoader).exists()).toBe(false);
		expect(wrapper.text()).toContain('ui.reusable.unknownContact');
	});

	it('calls the client unknown once the read thread has no client', () => {
		sessionThreads.set('thread-1', {
			members: [],
		});
		const wrapper = mountBar(
			makeTask({
				thread: {
					id: 'thread-1',
				},
			}),
		);

		expect(wrapper.text()).toContain('ui.reusable.unknownContact');
	});

	it('offers to end a live chat and no timer', () => {
		const wrapper = mountBar(makeTask());

		expect(endButton(wrapper).exists()).toBe(true);
		expect(wrapper.find('.post-processing-timer').exists()).toBe(false);
	});

	it('names the End button in a tooltip, but not while it is ending', async () => {
		let finishEnding!: () => void;
		endChatMock.mockReturnValue(
			new Promise<void>((resolve) => {
				finishEnding = resolve;
			}),
		);
		const wrapper = mountBar(makeTask());
		expect(endButton(wrapper).attributes('data-tooltip')).toBe(
			'ui.pages.chats.topBar.end',
		);

		await endButton(wrapper).trigger('click');
		await confirmCloseChat(wrapper);
		expect(endButton(wrapper).attributes('data-loading')).toBe('true');
		expect(endButton(wrapper).attributes('data-tooltip')).toBeUndefined();

		finishEnding();
		await flushPromises();
	});

	describe('while the chat is offered (AC_06.01.04)', () => {
		const mountOfferedBar = async (task = makeTask()) => {
			const wrapper = mountBar(task);
			useOffersStore().offers = [
				{
					id: String(task.id),
				} as Offer,
			];
			await nextTick();
			return wrapper;
		};

		it('offers accept and decline instead of the chat actions', async () => {
			const wrapper = await mountOfferedBar();

			expect(wrapper.find('.offer-actions-stub').exists()).toBe(true);
			expect(endButton(wrapper).exists()).toBe(false);
			expect(wrapper.find('.button.pin').exists()).toBe(false);
			expect(wrapper.find('.button.chat-transfer--filled').exists()).toBe(
				false,
			);
		});

		it('offers nothing to act on for a chat that is not an offer', () => {
			const wrapper = mountBar(makeTask());

			expect(wrapper.find('.offer-actions-stub').exists()).toBe(false);
		});

		it('still shows who the chat is with and its queue', async () => {
			const wrapper = await mountOfferedBar(makeReadTask());

			expect(wrapper.text()).toContain('irakuhar');
			expect(wrapper.text()).toContain('Support');
		});

		it('accepts the offer through the offers store', async () => {
			const task = makeTask();
			const wrapper = await mountOfferedBar(task);
			const accept = vi
				.spyOn(useOffersStore(), 'accept')
				.mockResolvedValue(undefined);

			await wrapper.find('.accept').trigger('click');

			expect(accept).toHaveBeenCalledWith(String(task.id));
		});

		it('declines the offer through the offers store', async () => {
			const task = makeTask();
			const wrapper = await mountOfferedBar(task);
			const decline = vi
				.spyOn(useOffersStore(), 'decline')
				.mockResolvedValue(undefined);

			await wrapper.find('.decline').trigger('click');

			expect(decline).toHaveBeenCalledWith(String(task.id));
		});

		it('declines the offer on Alt+E, without ending anything', async () => {
			const task = makeTask();
			await mountOfferedBar(task);
			const decline = vi
				.spyOn(useOffersStore(), 'decline')
				.mockResolvedValue(undefined);

			pressAlt('KeyE');

			expect(decline).toHaveBeenCalledWith(String(task.id));
			expect(endChatMock).not.toHaveBeenCalled();
		});

		it('opens no transfer on Alt+T', async () => {
			const wrapper = await mountOfferedBar(
				makeTask({
					thread: {
						id: 'thread-1',
					},
				}),
			);

			pressAlt('KeyT');
			await nextTick();

			expect(transferPopup(wrapper).exists()).toBe(false);
		});

		it('gives way to the chat actions once the offer is gone', async () => {
			const wrapper = await mountOfferedBar();

			useOffersStore().offers = [];
			await nextTick();

			expect(wrapper.find('.offer-actions-stub').exists()).toBe(false);
			expect(endButton(wrapper).exists()).toBe(true);
		});
	});

	it('keeps pin in place but disabled', () => {
		const wrapper = mountBar(makeTask());

		const pin = wrapper.find('.button.pin');
		expect(pin.exists()).toBe(true);
		expect(pin.attributes('disabled')).toBeDefined();
	});

	describe('transfer (AC_06.04.01)', () => {
		const makeThreadTask = (overrides = {}) =>
			makeTask({
				thread: {
					id: 'thread-1',
				},
				...overrides,
			});

		it('disables transfer for a task without a thread', () => {
			const wrapper = mountBar(makeTask());

			expect(transferButton(wrapper).exists()).toBe(true);
			expect(transferButton(wrapper).attributes('disabled')).toBeDefined();
		});

		it("opens the transfer popup for the chat's thread", async () => {
			const wrapper = mountBar(makeThreadTask());
			expect(transferButton(wrapper).attributes('disabled')).toBeUndefined();
			expect(transferPopup(wrapper).exists()).toBe(false);

			await transferButton(wrapper).trigger('click');

			expect(transferPopup(wrapper).attributes('data-thread-id')).toBe(
				'thread-1',
			);
		});

		it('closes the popup when it asks to', async () => {
			const wrapper = mountBar(makeThreadTask());
			await transferButton(wrapper).trigger('click');

			await wrapper.find('.transfer-popup-close').trigger('click');

			expect(transferPopup(wrapper).exists()).toBe(false);
		});

		it('does not carry an open popup over to the next chat', async () => {
			const wrapper = mountBar(makeThreadTask());
			await transferButton(wrapper).trigger('click');
			expect(transferPopup(wrapper).exists()).toBe(true);

			await wrapper.setProps({
				task: makeThreadTask() as never,
			});

			expect(transferPopup(wrapper).exists()).toBe(false);
		});

		it('disables transfer once the chat is in post-processing', async () => {
			const task = makeThreadTask();
			const wrapper = mountBar(task);

			task.state = 'processing';
			task.totalProcessingSec = 100;
			task.processingTimeoutAt = NOW + 59_000;
			await nextTick();

			expect(transferButton(wrapper).attributes('disabled')).toBeDefined();
		});

		it('closes an open popup once the chat goes into post-processing', async () => {
			const task = makeThreadTask();
			const wrapper = mountBar(task);
			await transferButton(wrapper).trigger('click');
			expect(transferPopup(wrapper).exists()).toBe(true);

			task.state = 'processing';
			task.totalProcessingSec = 100;
			task.processingTimeoutAt = NOW + 59_000;
			await nextTick();

			expect(transferPopup(wrapper).exists()).toBe(false);
		});

		it('opens the transfer popup on Alt+T and closes it on the next', async () => {
			const wrapper = mountBar(makeThreadTask());

			pressAlt('KeyT');
			await nextTick();
			expect(transferPopup(wrapper).attributes('data-thread-id')).toBe(
				'thread-1',
			);

			pressAlt('KeyT');
			await nextTick();
			expect(transferPopup(wrapper).exists()).toBe(false);
		});

		it('keeps Alt+T, with nothing to open, for a chat that cannot be transferred', async () => {
			const wrapper = mountBar(makeTask());

			const event = pressAlt('KeyT');
			await nextTick();

			expect(transferPopup(wrapper).exists()).toBe(false);
			expect(event.defaultPrevented).toBe(true);
		});
	});

	describe('Alt+E (WS-164)', () => {
		it('asks to confirm, as the End button does', async () => {
			const task = makeTask();
			endChatMock.mockResolvedValue(undefined);
			const wrapper = mountBar(task);

			pressAlt('KeyE');
			await nextTick();
			expect(closeChatPopup(wrapper).exists()).toBe(true);
			expect(endChatMock).not.toHaveBeenCalled();

			await confirmCloseChat(wrapper);
			expect(endChatMock).toHaveBeenCalledWith(task);
		});

		it('neither confirms nor closes the popup on a second press', async () => {
			const wrapper = mountBar(makeTask());

			pressAlt('KeyE');
			await nextTick();
			pressAlt('KeyE');
			await nextTick();

			expect(closeChatPopup(wrapper).exists()).toBe(true);
			expect(endChatMock).not.toHaveBeenCalled();
		});

		it('does not ask again while the chat is ending', async () => {
			endChatMock.mockResolvedValue(undefined);
			const wrapper = mountBar(makeTask());
			pressAlt('KeyE');
			await nextTick();
			await confirmCloseChat(wrapper);

			pressAlt('KeyE');
			await flushPromises();

			expect(closeChatPopup(wrapper).exists()).toBe(false);
			expect(endChatMock).toHaveBeenCalledOnce();
		});

		it('does nothing over an open transfer popup', async () => {
			const wrapper = mountBar(
				makeTask({
					thread: {
						id: 'thread-1',
					},
				}),
			);
			await transferButton(wrapper).trigger('click');

			pressAlt('KeyE');
			await nextTick();

			expect(closeChatPopup(wrapper).exists()).toBe(false);
			expect(transferPopup(wrapper).exists()).toBe(true);
			expect(endChatMock).not.toHaveBeenCalled();
		});

		it('keeps the press in post-processing, with nothing to end', async () => {
			const task = makeTask();
			const wrapper = mountBar(task);
			task.state = 'processing';
			task.totalProcessingSec = 100;
			task.processingTimeoutAt = NOW + 59_000;
			await nextTick();

			const event = pressAlt('KeyE');
			await nextTick();

			expect(closeChatPopup(wrapper).exists()).toBe(false);
			// taken, so it never reaches the live call in the dock
			expect(event.defaultPrevented).toBe(true);
		});

		it('leaves Alt+M and Alt+H to the live call', () => {
			mountBar(makeTask());

			expect(pressAlt('KeyM').defaultPrevented).toBe(false);
			expect(pressAlt('KeyH').defaultPrevented).toBe(false);
		});
	});

	describe('confirming the end (WS-247)', () => {
		it('asks first, and ends the chat once confirmed', async () => {
			const task = makeTask();
			endChatMock.mockResolvedValue(undefined);
			const wrapper = mountBar(task);
			expect(closeChatPopup(wrapper).exists()).toBe(false);

			await endButton(wrapper).trigger('click');
			expect(closeChatPopup(wrapper).exists()).toBe(true);
			expect(endChatMock).not.toHaveBeenCalled();

			await confirmCloseChat(wrapper);
			expect(endChatMock).toHaveBeenCalledWith(task);
			// closed at once: the loading End button stands for the request
			expect(closeChatPopup(wrapper).exists()).toBe(false);
		});

		it('leaves the chat active when the agent declines', async () => {
			const wrapper = mountBar(makeTask());
			await endButton(wrapper).trigger('click');

			await wrapper.find('.close-chat-popup-close').trigger('click');

			expect(closeChatPopup(wrapper).exists()).toBe(false);
			expect(endChatMock).not.toHaveBeenCalled();
			expect(endButton(wrapper).attributes('data-loading')).not.toBe('true');
		});

		it('does not carry an open popup over to the next chat', async () => {
			const wrapper = mountBar(makeTask());
			await endButton(wrapper).trigger('click');
			expect(closeChatPopup(wrapper).exists()).toBe(true);

			await wrapper.setProps({
				task: makeTask() as never,
			});

			expect(closeChatPopup(wrapper).exists()).toBe(false);
		});

		it('closes an open popup once the chat goes into post-processing', async () => {
			const task = makeTask();
			const wrapper = mountBar(task);
			await endButton(wrapper).trigger('click');
			expect(closeChatPopup(wrapper).exists()).toBe(true);

			task.state = 'processing';
			task.totalProcessingSec = 100;
			task.processingTimeoutAt = NOW + 59_000;
			await nextTick();

			expect(closeChatPopup(wrapper).exists()).toBe(false);
		});

		it('opens no transfer over the popup on Alt+T', async () => {
			const wrapper = mountBar(
				makeTask({
					thread: {
						id: 'thread-1',
					},
				}),
			);
			await endButton(wrapper).trigger('click');

			pressAlt('KeyT');
			await nextTick();

			expect(transferPopup(wrapper).exists()).toBe(false);
			expect(closeChatPopup(wrapper).exists()).toBe(true);
		});
	});

	it('reports a failed end and lets the agent try again', async () => {
		endChatMock.mockRejectedValue(new Error('offline'));
		const wrapper = mountBar(makeTask());

		await endButton(wrapper).trigger('click');
		await confirmCloseChat(wrapper);
		await flushPromises();

		expect(emitMock).toHaveBeenCalledWith('notification', {
			type: 'error',
			text: 'offline',
		});
		expect(endButton(wrapper).attributes('data-loading')).not.toBe('true');
	});

	it('swaps ending for the countdown once the chat is in post-processing', async () => {
		const task = makeTask();
		const wrapper = mountBar(task);

		task.state = 'processing';
		task.totalProcessingSec = 100;
		task.processingTimeoutAt = NOW + 59_000;
		await nextTick();

		expect(wrapper.find('.post-processing-timer').text()).toContain('00:59');
		expect(endButton(wrapper).exists()).toBe(false);
	});
});
