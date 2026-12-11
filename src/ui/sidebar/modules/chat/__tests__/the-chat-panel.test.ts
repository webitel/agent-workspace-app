import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { nextTick, shallowRef } from 'vue';
import type { Task } from 'webitel-sdk';

import type { IThread } from '../../../../../features/chats/types/ChatSession.types';

vi.mock(
	'../../../../../features/chats/modules/info/components/chat-info-panel.vue',
	() => ({
		default: {
			name: 'ChatInfoPanel',
			props: [
				'content',
			],
			template: '<div class="chat-info-panel-stub" />',
		},
	}),
);

const sessionThread = shallowRef<IThread | null>(null);
const sessionThreadIds: string[] = [];

// the session's own loading is covered by its store's tests
vi.mock('../../../../../features/chats/store/chat-session', () => ({
	useChatSessionStore: (threadId: string) => {
		sessionThreadIds.push(threadId);
		return {
			get thread() {
				return sessionThread.value;
			},
		};
	},
}));

const { default: TheChatPanel } = await import('../the-chat-panel.vue');

const task = {
	queue: {
		id: 1,
		name: 'Support',
	},
	createdAt: 1_700_000_000_000,
	bridgedAt: 1_700_000_020_000,
	thread: {
		id: 'thread-1',
		members: [],
	},
} as unknown as Task;

const mountPanel = () =>
	mount(TheChatPanel, {
		props: {
			task,
			threadId: 'thread-1',
		},
	});

describe('the-chat-panel', () => {
	it("shows the chat's info from its task", () => {
		const wrapper = mountPanel();

		expect(
			wrapper
				.findComponent({
					name: 'ChatInfoPanel',
				})
				.props('content'),
		).toMatchObject({
			queueName: 'Support',
			acceptedAt: 1_700_000_020_000,
		});
	});

	it("reads the chat's session thread once the session has it", async () => {
		sessionThread.value = null;
		const wrapper = mountPanel();

		sessionThread.value = {
			id: 'thread-1',
			channel: {
				name: 'Support bot',
			},
			members: [],
		} as unknown as IThread;
		await nextTick();

		expect(sessionThreadIds).toContain('thread-1');
		expect(
			wrapper
				.findComponent({
					name: 'ChatInfoPanel',
				})
				.props('content'),
		).toMatchObject({
			channel: 'Support bot',
		});
	});
});
