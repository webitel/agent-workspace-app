import { mount } from '@vue/test-utils';
import { WtLoader } from '@webitel/ui-sdk/components';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const openChatMock = vi.fn();
const chatsStore = {
	openChat: openChatMock,
	mainChat: undefined as
		| {
				id: string;
		  }
		| undefined,
};
vi.mock('../../../../../../../store/chats', () => ({
	useChatsStore: () => chatsStore,
}));

const previewsStore = {
	// who each chat is with and its queue, by thread id
	headers: {} as Record<string, unknown>,
	header: (threadId: string) => previewsStore.headers[threadId] ?? {},
	// what each chat's item shows as its last message, by thread id
	lastMessages: {} as Record<string, unknown>,
	lastMessage: (threadId: string) => previewsStore.lastMessages[threadId],
	// the chats still being read from the server
	loadingThreads: [] as string[],
	isLoading: (threadId: string) =>
		previewsStore.loadingThreads.includes(threadId),
	isUnread: vi.fn((_threadId: string) => false),
	// each chat's unread count, by thread id
	unreadByThread: {} as Record<string, number>,
	unreadCount: (threadId: string) => previewsStore.unreadByThread[threadId],
};
vi.mock('../../../store/chat-previews', () => ({
	useChatPreviewsStore: () => previewsStore,
}));

const accountStore = {
	account: null as unknown,
};
vi.mock('../../../../../../../store/chat-account', () => ({
	useChatAccountStore: () => accountStore,
}));

import agentAvatar from '../../../../../../../../../app/assets/ws-unknown-user-avatar.svg';
import ChatPreview from '../chat-preview.vue';

const account = {
	contact: {
		sub: '42',
		iss: 'webitel',
	},
};

const mountPreview = () =>
	mount(ChatPreview, {
		props: {
			threadId: 't1',
		},
	});

// 09:05 today, so the item shows a clock time whatever day the suite runs
const today0905 = new Date().setHours(9, 5, 0, 0);

describe('chat-preview', () => {
	beforeEach(() => {
		openChatMock.mockClear();
		chatsStore.mainChat = undefined;
		previewsStore.isUnread.mockReturnValue(false);
		previewsStore.headers = {
			t1: {
				name: 'john',
				queueName: 'Support',
			},
		};
		previewsStore.lastMessages = {
			t1: {
				id: 'm1',
				body: 'message text',
				at: today0905,
				senderContact: {
					sub: 'client-1',
					iss: 'telegram',
				},
			},
		};
		previewsStore.unreadByThread = {};
		previewsStore.loadingThreads = [];
		accountStore.account = account;
	});

	describe('unread counter', () => {
		it('shows the number of messages the agent has not seen', () => {
			previewsStore.unreadByThread = {
				t1: 4,
			};

			expect(mountPreview().find('.wt-badge').text()).toBe('4');
		});

		it('is absent when everything has been seen', () => {
			previewsStore.unreadByThread = {
				t1: 0,
			};

			expect(mountPreview().find('.wt-badge').exists()).toBe(false);
		});

		it('is absent while nothing is known of the chat', () => {
			expect(mountPreview().find('.wt-badge').exists()).toBe(false);
		});
	});

	it('shows who the client is, the last message and the queue', () => {
		const wrapper = mountPreview();

		expect(wrapper.find('.client-identity-block__name').text()).toBe('john');
		expect(wrapper.find('.last-message-text__body').text()).toBe(
			'message text',
		);
		expect(wrapper.find('.chat-preview-footer').text()).toContain('Support');
	});

	it('shows when the last message was sent', () => {
		expect(mountPreview().find('.chat-preview__time').text()).toBe('09:05');
	});

	it('opens the chat by its thread id on click', async () => {
		await mountPreview().trigger('click');

		expect(openChatMock).toHaveBeenCalledWith('t1');
	});

	describe('selected state', () => {
		it('is selected while its chat is the one open in the central panel', () => {
			chatsStore.mainChat = {
				id: 't1',
			};
			const wrapper = mountPreview();

			expect(wrapper.classes()).toContain('chat-preview--selected');
			expect(wrapper.attributes('aria-current')).toBe('true');
		});

		it('is not selected while another chat is open', () => {
			chatsStore.mainChat = {
				id: 'other',
			};
			const wrapper = mountPreview();

			expect(wrapper.classes()).not.toContain('chat-preview--selected');
			expect(wrapper.attributes('aria-current')).toBeUndefined();
		});

		it('is not selected while no chat is open', () => {
			expect(mountPreview().classes()).not.toContain('chat-preview--selected');
		});
	});

	describe('who wrote the last message', () => {
		it("shows the client's message in the client look", () => {
			const wrapper = mountPreview();

			expect(wrapper.find('.last-message-text').classes()).toContain(
				'last-message-text--client-read',
			);
			expect(wrapper.find('.chat-preview-body .wt-avatar').exists()).toBe(true);
		});

		// AC_02.03.01: an unread client message is the coloured one
		it("shows the client's unread message in the unread look", () => {
			previewsStore.isUnread.mockReturnValue(true);
			const wrapper = mountPreview();

			expect(previewsStore.isUnread).toHaveBeenCalledWith('t1');
			expect(wrapper.find('.last-message-text').classes()).toContain(
				'last-message-text--client-unread',
			);
		});

		// AC_02.03.01: the standard agent avatar and no colour
		it("shows the agent's own message in the agent look", () => {
			previewsStore.lastMessages = {
				t1: {
					id: 'm1',
					body: 'my reply',
					at: today0905,
					senderContact: {
						sub: '42',
						iss: 'webitel',
					},
				},
			};
			const wrapper = mountPreview();

			expect(wrapper.find('.last-message-text').classes()).toContain(
				'last-message-text--agent',
			);
			expect(
				wrapper.find('.chat-preview-body .wt-avatar__img').attributes('src'),
			).toBe(agentAvatar);
		});

		// the agent's account has not loaded: no avatar rather than a wrong one
		it('shows no avatar while it cannot be told', () => {
			accountStore.account = null;
			const wrapper = mountPreview();

			expect(wrapper.find('.last-message-text__body').text()).toBe(
				'message text',
			);
			expect(wrapper.find('.chat-preview-body .wt-avatar').exists()).toBe(
				false,
			);
		});
	});

	describe('before the chat is loaded', () => {
		beforeEach(() => {
			previewsStore.loadingThreads = [
				't1',
			];
			previewsStore.headers = {};
		});

		it('covers the client with a loader', () => {
			const wrapper = mountPreview();

			expect(wrapper.findComponent(WtLoader).exists()).toBe(true);
		});

		it('calls the client unknown once the read found none', () => {
			previewsStore.loadingThreads = [];
			const wrapper = mountPreview();

			expect(wrapper.findComponent(WtLoader).exists()).toBe(false);
			expect(wrapper.find('.client-identity-block__name').text()).toBe(
				'ui.reusable.unknownContact',
			);
		});
	});

	describe('before the last message is known', () => {
		beforeEach(() => {
			previewsStore.lastMessages = {};
		});

		it('shows the chat but no message', () => {
			const wrapper = mountPreview();

			expect(wrapper.find('.client-identity-block__name').text()).toBe('john');
			expect(wrapper.find('.chat-preview-body').exists()).toBe(false);
			expect(wrapper.find('.chat-preview__time').exists()).toBe(false);
		});
	});

	it('shows no queue line for a chat without a queue', () => {
		previewsStore.headers = {
			t1: {
				name: 'john',
			},
		};
		const wrapper = mountPreview();

		expect(wrapper.find('.chat-preview-footer').exists()).toBe(false);
	});
});
