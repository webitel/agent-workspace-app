import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import TheChatsWorkspace from '../the-chats-workspace.vue';

const routeParams = {
	threadId: '' as string,
};
vi.mock('vue-router', () => ({
	useRoute: () => ({
		params: routeParams,
	}),
}));

const isOpenMock = vi.fn((..._args: unknown[]) => true);
const openChatMock = vi.fn();
vi.mock('../../../../../../features/chats/store/chats', () => ({
	useChatsStore: () => ({
		isOpen: (...args: unknown[]) => isOpenMock(...args),
		openChat: (...args: unknown[]) => openChatMock(...args),
	}),
}));

vi.mock('../the-chat-previews-list.vue', () => ({
	default: {
		name: 'TheChatPreviewsList',
		template: '<div />',
	},
}));

const mountWorkspace = () =>
	mount(TheChatsWorkspace, {
		global: {
			plugins: [
				createTestingPinia({
					createSpy: vi.fn,
				}),
			],
			stubs: {
				'router-view': true,
			},
		},
	});

describe('the-chats-workspace', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		routeParams.threadId = '';
		isOpenMock.mockReturnValue(true);
	});

	it('opens the chat in the URL when it is not open, as after a refresh', () => {
		routeParams.threadId = 'chat-1';
		isOpenMock.mockReturnValue(false);

		mountWorkspace();

		expect(openChatMock).toHaveBeenCalledWith('chat-1');
	});

	it('leaves an open chat as it is', () => {
		routeParams.threadId = 'chat-1';

		mountWorkspace();

		expect(openChatMock).not.toHaveBeenCalled();
	});

	it('opens nothing when there is no chat in the URL', () => {
		mountWorkspace();

		expect(openChatMock).not.toHaveBeenCalled();
	});
});
