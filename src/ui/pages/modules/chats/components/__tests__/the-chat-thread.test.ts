import { createTestingPinia } from '@pinia/testing';
import { flushPromises, mount } from '@vue/test-utils';
import { setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useChatSessionStore } from '../../../../../../features/chats/store/chat-session';
import TheChatThread from '../the-chat-thread.vue';

vi.mock('vue-router', () => ({
	useRoute: () => ({
		params: {
			threadId: 'chat-1',
		},
	}),
}));

// Mock the ui-chats /v2 entry: importing the real ChatThread pulls the
// styleguide/ui-sdk asset tree (svg?raw) that vitest refuses to transform.
// A stub that captures props is enough to check the thread's wiring.
vi.mock('@webitel/ui-chats/v2', () => ({
	ChatThreadMode: {
		Awaiting: 'awaiting',
		Active: 'active',
		Readonly: 'readonly',
	},
	ChatComposerAction: {
		Attach: 'attach',
		Emoji: 'emoji',
		Send: 'send',
	},
	ChatThread: {
		name: 'ChatThread',
		props: [
			'thread',
			'messages',
			'readStates',
			'selfMemberId',
			'mode',
			'hasMore',
			'unreadFromId',
			'unreadCount',
			'draft',
			'actions',
			'onLoadMore',
			'onSend',
			'onAttach',
			'onRetry',
		],
		emits: [
			'seen',
			'bottom-change',
			'unread-seen',
			'update:draft',
		],
		// the history element is where the quick replies panel teleports to
		template:
			'<div class="chat-thread-stub"><div class="chat-thread__history" /><slot name="history-end" /><slot name="actions" :focus="() => {}" :disabled="false" /></div>',
	},
}));

// why a chat cannot snooze is the store's to decide; the view only asks
const unsnoozableThreadIds = new Set<string>();
vi.mock(
	'../../../../../../features/chats/modules/chat-previews-list/modules/tabs/store/chat-snoozed',
	() => ({
		useChatSnoozedStore: () => ({
			canSnooze: (threadId: string) => !unsnoozableThreadIds.has(threadId),
		}),
	}),
);

const ChatSnoozeButtonStub = {
	name: 'ChatSnoozeButton',
	props: [
		'threadId',
	],
	template: '<button class="chat-snooze-button-stub" />',
};

const QuickRepliesButtonStub = {
	name: 'QuickRepliesButton',
	props: [
		'isOpen',
		'disabled',
	],
	emits: [
		'toggle',
	],
	template:
		'<button class="quick-replies-button-stub" @click="$emit(\x27toggle\x27)" />',
};

const QuickRepliesPanelStub = {
	name: 'QuickRepliesPanel',
	props: [
		'search',
	],
	template: '<section class="quick-replies-panel-stub" />',
};

const mountThread = (
	props = {},
	pinia = createTestingPinia({
		createSpy: vi.fn,
	}),
	stubs: Record<string, unknown> = {},
) =>
	mount(TheChatThread, {
		props,
		global: {
			plugins: [
				pinia,
			],
			stubs: {
				ChatSnoozeButton: ChatSnoozeButtonStub,
				QuickRepliesButton: QuickRepliesButtonStub,
				QuickRepliesPanel: QuickRepliesPanelStub,
				...stubs,
			},
		},
	});

const chatThread = (wrapper: ReturnType<typeof mountThread>) =>
	wrapper.findComponent({
		name: 'ChatThread',
	});

const withThread = async (wrapper: ReturnType<typeof mountThread>) => {
	const store = useChatSessionStore('chat-1');
	store.thread = {
		id: 'chat-1',
		members: [],
	} as never;
	await wrapper.vm.$nextTick();
	return store;
};

describe('the-chat-thread', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		unsnoozableThreadIds.clear();
	});

	// AC_03.02.01: Snooze sits after the newest message of an active chat
	describe('snooze button', () => {
		const snoozeButton = (wrapper: ReturnType<typeof mountThread>) =>
			wrapper.findComponent({
				name: 'ChatSnoozeButton',
			});

		it('offers Snooze in an active chat', async () => {
			const wrapper = mountThread({
				mode: 'active',
			});
			await withThread(wrapper);

			expect(snoozeButton(wrapper).props('threadId')).toBe('chat-1');
		});

		it('offers no Snooze in a chat that is not active', async () => {
			const wrapper = mountThread({
				mode: 'readonly',
			});
			await withThread(wrapper);

			expect(snoozeButton(wrapper).exists()).toBe(false);
		});

		it('offers no Snooze in a chat that cannot snooze', async () => {
			unsnoozableThreadIds.add('chat-1');
			const wrapper = mountThread({
				mode: 'active',
			});
			await withThread(wrapper);

			expect(snoozeButton(wrapper).exists()).toBe(false);
		});
	});

	it('renders nothing until the thread has loaded', () => {
		const wrapper = mountThread();
		expect(chatThread(wrapper).exists()).toBe(false);
	});

	it('passes the store’s thread, messages, read positions and paging state through', async () => {
		const wrapper = mountThread();
		const store = await withThread(wrapper);
		// computed in the store; the testing pinia lets a test set them
		const writable = store as unknown as Record<string, unknown>;
		writable.messages = [
			{
				id: 'm1',
				body: 'hello',
			},
		];
		writable.readStates = {
			'm-client': {
				readUpToSeq: 1,
			},
		};
		writable.hasMore = true;
		await wrapper.vm.$nextTick();

		expect(chatThread(wrapper).props('thread')).toMatchObject({
			id: 'chat-1',
		});
		expect(chatThread(wrapper).props('messages')).toEqual([
			expect.objectContaining({
				id: 'm1',
			}),
		]);
		expect(chatThread(wrapper).props('readStates')).toEqual({
			'm-client': {
				readUpToSeq: 1,
			},
		});
		expect(chatThread(wrapper).props('hasMore')).toBe(true);
		expect(chatThread(wrapper).props('actions')).toEqual([
			'attach',
			'emoji',
			'send',
		]);
	});

	it('hands the store’s send and paging actions straight to ChatThread', async () => {
		const wrapper = mountThread();
		const store = await withThread(wrapper);

		expect(chatThread(wrapper).props('onSend')).toBe(store.sendText);
		expect(chatThread(wrapper).props('onAttach')).toBe(store.sendFiles);
		expect(chatThread(wrapper).props('onLoadMore')).toBe(store.loadMore);
	});

	it('retries through the store and keeps a failed retry out of the error handler', async () => {
		const wrapper = mountThread();
		const store = await withThread(wrapper);
		const offline = new Error('offline');
		vi.mocked(store.retry).mockRejectedValueOnce(offline);
		const message = {
			id: 'm-failed',
		} as Parameters<typeof store.retry>[0]['message'];

		await expect(
			chatThread(wrapper).props('onRetry')({
				message,
			}),
		).resolves.toBeUndefined();
		expect(store.retry).toHaveBeenCalledWith({
			message,
		});
	});

	it('passes the mode the chat window decided, read-only by default', async () => {
		const wrapper = mountThread();
		await withThread(wrapper);
		expect(chatThread(wrapper).props('mode')).toBe('readonly');

		await wrapper.setProps({
			mode: 'active',
		});
		expect(chatThread(wrapper).props('mode')).toBe('active');
	});

	it('reads the thread when the operator sees its newest message', async () => {
		const wrapper = mountThread();
		const store = await withThread(wrapper);
		vi.mocked(store.markRead).mockResolvedValue(undefined);

		await chatThread(wrapper).vm.$emit('seen', {
			id: 'm1',
		});

		expect(store.markRead).toHaveBeenCalledOnce();
	});

	it('reads nothing while the chat is only an offer', async () => {
		const wrapper = mountThread({
			mode: 'awaiting',
		});
		const store = await withThread(wrapper);

		await chatThread(wrapper).vm.$emit('seen', {
			id: 'm1',
		});

		expect(store.markRead).not.toHaveBeenCalled();
	});

	it('does not surface a failed read', async () => {
		const wrapper = mountThread();
		const store = await withThread(wrapper);
		vi.mocked(store.markRead).mockRejectedValue(new Error('offline'));

		await chatThread(wrapper).vm.$emit('seen', {
			id: 'm1',
		});
		await flushPromises();

		expect(wrapper.exists()).toBe(true);
	});

	// US_30.08: the timeline decides "New messages" and the badge; the view reports
	describe('new messages', () => {
		it('passes the timeline’s divider position and badge through', async () => {
			const wrapper = mountThread();
			const store = await withThread(wrapper);
			const writable = store as unknown as Record<string, unknown>;
			writable.unreadFromId = 'm2';
			writable.unreadCount = 3;
			await wrapper.vm.$nextTick();

			expect(chatThread(wrapper).props('unreadFromId')).toBe('m2');
			expect(chatThread(wrapper).props('unreadCount')).toBe(3);
		});

		it('tells the timeline whether the newest messages are in view', async () => {
			const wrapper = mountThread({
				mode: 'active',
			});
			const store = await withThread(wrapper);

			await chatThread(wrapper).vm.$emit('bottom-change', true);
			expect(store.setAtBottom).toHaveBeenLastCalledWith(true);

			await chatThread(wrapper).vm.$emit('bottom-change', false);
			expect(store.setAtBottom).toHaveBeenLastCalledWith(false);
		});

		it('counts nothing as in view while the chat is only an offer, until it is taken', async () => {
			const wrapper = mountThread({
				mode: 'awaiting',
			});
			const store = await withThread(wrapper);

			await chatThread(wrapper).vm.$emit('bottom-change', true);
			expect(store.setAtBottom).toHaveBeenLastCalledWith(false);

			await wrapper.setProps({
				mode: 'active',
			});
			expect(store.setAtBottom).toHaveBeenLastCalledWith(true);
		});

		it('drops the divider once ui-chats reports it seen', async () => {
			const wrapper = mountThread();
			const store = await withThread(wrapper);

			await chatThread(wrapper).vm.$emit('unread-seen');

			expect(store.dismissUnread).toHaveBeenCalledOnce();
		});

		it('drops the divider once the operator starts typing', async () => {
			const wrapper = mountThread({
				mode: 'active',
			});
			const store = await withThread(wrapper);

			await chatThread(wrapper).vm.$emit('update:draft', 'h');

			expect(store.dismissUnread).toHaveBeenCalledOnce();
		});

		it('drops the divider of a chat left, which counts as out of view', async () => {
			const wrapper = mountThread({
				mode: 'active',
			});
			const store = await withThread(wrapper);
			await chatThread(wrapper).vm.$emit('bottom-change', true);

			wrapper.unmount();

			expect(store.dismissUnread).toHaveBeenCalledOnce();
			expect(store.setAtBottom).toHaveBeenLastCalledWith(false);
		});
	});

	// US_3.3: the list opens over the history, which it finds once rendered
	describe('quick replies', () => {
		const openQuickReplies = async (
			wrapper: ReturnType<typeof mountThread>,
		) => {
			await wrapper.find('.quick-replies-button-stub').trigger('click');
			return wrapper.findComponent({
				name: 'QuickRepliesPanel',
			});
		};

		it('stops taking keys once closed, while the panel slides away', async () => {
			const handleKeydown = vi.fn();
			const wrapper = mountThread(
				{
					mode: 'active',
				},
				undefined,
				{
					// a panel that stays mounted when closed, as during its leave transition
					SlideUpOverlay: {
						template: '<div><slot /></div>',
					},
					QuickRepliesPanel: {
						...QuickRepliesPanelStub,
						methods: {
							handleKeydown,
						},
					},
				},
			);
			await withThread(wrapper);
			const button = wrapper.find('.quick-replies-button-stub');

			await button.trigger('click');
			await wrapper.trigger('keydown', {
				key: 'Enter',
			});
			expect(handleKeydown).toHaveBeenCalledOnce();

			await button.trigger('click');
			await wrapper.trigger('keydown', {
				key: 'Enter',
			});
			expect(handleKeydown).toHaveBeenCalledOnce();
		});

		it('closes when the chat stops being active', async () => {
			const wrapper = mountThread({
				mode: 'active',
			});
			await withThread(wrapper);
			expect((await openQuickReplies(wrapper)).exists()).toBe(true);

			// the chat ends: the window passes a new mode to this same instance
			await wrapper.setProps({
				mode: 'readonly',
			});

			expect(
				wrapper
					.findComponent({
						name: 'QuickRepliesPanel',
					})
					.exists(),
			).toBe(false);
		});

		it('opens over a thread that loads after mounting', async () => {
			const wrapper = mountThread({
				mode: 'active',
			});
			await withThread(wrapper);

			expect((await openQuickReplies(wrapper)).exists()).toBe(true);
		});

		it('opens over a thread already loaded when mounting', async () => {
			const pinia = createTestingPinia({
				createSpy: vi.fn,
			});
			setActivePinia(pinia);
			useChatSessionStore('chat-1').thread = {
				id: 'chat-1',
				members: [],
			} as never;
			const wrapper = mountThread(
				{
					mode: 'active',
				},
				pinia,
			);

			expect((await openQuickReplies(wrapper)).exists()).toBe(true);
		});
	});
});
