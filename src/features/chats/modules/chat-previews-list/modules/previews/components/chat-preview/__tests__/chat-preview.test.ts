import { mount } from '@vue/test-utils';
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
	// each chat's thread preview as chat-web-sdk keeps it, by thread id
	threadPreviews: {} as Record<string, unknown>,
	threadPreview: (threadId: string) => previewsStore.threadPreviews[threadId],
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

import { ChatChannelType } from '../../../../../../../enums/ChatChannelType.enum';
import ChatPreview from '../chat-preview.vue';

const account = {
	contact: {
		sub: '42',
		iss: 'webitel',
	},
};

const CLIENT = {
	id: 'member-client',
	contact: {
		sub: 'client-1',
		iss: 'telegram',
		name: 'John Smith',
		username: 'john',
	},
};

// 09:05 today, so the row shows a clock time whatever day the suite runs
const today0905 = new Date().setHours(9, 5, 0, 0);

// a chat-web-sdk message, as the thread preview holds its newest one
const buildMessage = (overrides: Record<string, unknown> = {}) => ({
	id: 'm1',
	threadId: 't1',
	type: 'text',
	body: 'message text',
	createdAt: today0905,
	sender: CLIENT,
	...overrides,
});

// the row's one source: who the client is, the channel, the queue and the
// last message all come with the thread chat-web-sdk read
const buildThreadPreview = (overrides: Record<string, unknown> = {}) => ({
	threadId: 't1',
	members: [
		CLIENT,
	],
	channel: {
		name: 'Support bot',
		type: ChatChannelType.ThreadChannelTypeTelegramBot,
	},
	queue: {
		id: '7',
		name: 'Support',
	},
	lastMessage: buildMessage(),
	...overrides,
});

// the task only puts the chat on the list: its snapshot of the thread is made
// to look different on purpose, so a row that read it would show
const task = {
	displayName: 'Task Name',
	displayNumber: '@task',
	queue: {
		id: 1,
		name: 'Task queue',
	},
	thread: {
		id: 't1',
		lastMsg: 'text from distribution',
		members: [],
	},
} as never;

const mountPreview = () =>
	mount(ChatPreview, {
		props: {
			task,
		},
	});

describe('chat-preview', () => {
	beforeEach(() => {
		openChatMock.mockClear();
		chatsStore.mainChat = undefined;
		previewsStore.isUnread.mockReturnValue(false);
		previewsStore.threadPreviews = {
			t1: buildThreadPreview(),
		};
		previewsStore.unreadByThread = {};
		accountStore.account = account;
	});

	describe('unread counter', () => {
		// AC_02.03.03: under the time, at the end of the channel line
		it('shows the number of messages the agent has not seen', () => {
			previewsStore.unreadByThread = {
				t1: 4,
			};

			const badge = mountPreview().find(
				'.client-identity-block__channel .wt-badge',
			);
			expect(badge.attributes('value')).toBe('4');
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

	it('shows who the client is, the last message and the queue from the thread, not the task', () => {
		const wrapper = mountPreview();

		expect(wrapper.find('.client-identity-block__name').text()).toBe('john');
		expect(wrapper.find('.last-message-text__body').text()).toBe(
			'message text',
		);
		expect(wrapper.find('.chat-preview-footer').text()).toContain('Support');
		expect(wrapper.text()).not.toContain('Task');
	});

	describe('chat channel', () => {
		// AC_02.03.01 p.3: the gateway's logo and name
		it('shows the gateway name with its logo', () => {
			const line = mountPreview().find('.client-identity-block__channel');

			expect(line.text()).toContain('vocabulary.channel:');
			expect(line.find('.client-identity-block__channel-value').text()).toBe(
				'Support bot',
			);
			expect(line.find('.wt-icon').exists()).toBe(true);
		});

		it('shows the name alone for a type without a logo', () => {
			previewsStore.threadPreviews = {
				t1: buildThreadPreview({
					channel: {
						name: 'Sales',
					},
				}),
			};

			const line = mountPreview().find('.client-identity-block__channel');

			expect(line.text()).toContain('Sales');
			expect(line.find('.wt-icon').exists()).toBe(false);
		});

		// an internal chat comes through no gateway
		it('shows no channel line for a chat without one', () => {
			previewsStore.threadPreviews = {
				t1: buildThreadPreview({
					channel: undefined,
				}),
			};

			expect(
				mountPreview().find('.client-identity-block__channel').exists(),
			).toBe(false);
		});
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

		it("shows the agent's own message in the agent look", () => {
			previewsStore.threadPreviews = {
				t1: buildThreadPreview({
					lastMessage: buildMessage({
						body: 'my reply',
						sender: {
							id: 'member-agent',
							contact: {
								sub: '42',
								iss: 'webitel',
							},
						},
					}),
				}),
			};
			const wrapper = mountPreview();

			expect(wrapper.find('.last-message-text').classes()).toContain(
				'last-message-text--agent',
			);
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

	it('shows the chat but no message for a thread without one', () => {
		previewsStore.threadPreviews = {
			t1: buildThreadPreview({
				lastMessage: undefined,
			}),
		};
		const wrapper = mountPreview();

		expect(wrapper.find('.client-identity-block__name').text()).toBe('john');
		expect(wrapper.find('.chat-preview-body').exists()).toBe(false);
		expect(wrapper.find('.chat-preview__time').exists()).toBe(false);
	});

	// listed before chat-web-sdk has read its thread: the task's snapshot is not
	// shown in its place
	it('shows nothing of the task before the thread is read', () => {
		previewsStore.threadPreviews = {};
		const wrapper = mountPreview();

		expect(wrapper.find('.client-identity-block__name').text()).toBe(
			'ui.reusable.unknownContact',
		);
		expect(wrapper.find('.client-identity-block__channel').exists()).toBe(
			false,
		);
		expect(wrapper.find('.chat-preview-body').exists()).toBe(false);
		expect(wrapper.text()).not.toContain('Task');
	});

	// the expand control is laid out on every row, queue or not
	it('keeps the footer without a queue line for a chat without a queue', () => {
		previewsStore.threadPreviews = {
			t1: buildThreadPreview({
				queue: undefined,
			}),
		};
		const footer = mountPreview().find('.chat-preview-footer');

		expect(footer.find('.chat-preview-footer__text').exists()).toBe(false);
		expect(footer.find('.chat-preview-footer__expand').exists()).toBe(true);
	});
});
