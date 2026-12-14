import { createTestingPinia } from '@pinia/testing';
import { flushPromises } from '@vue/test-utils';
import { ChatsSocketMessage } from '@webitel/chat-web-sdk';
import { setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeChatsSocketClient } from '../../../../__tests__/helpers/fakeChatsSocketClient';

const fetchThreadsMock = vi.fn();

vi.mock('../../../../api/chatSdk', () => ({
	accountService: {
		getAccount: vi.fn().mockResolvedValue({
			contact: {
				sub: '42',
				iss: 'webitel',
			},
		}),
	},
	threadsService: {
		fetchThreads: (...args: unknown[]) => fetchThreadsMock(...args),
		fetchCounters: vi.fn(),
	},
}));

let socket = createFakeChatsSocketClient();
let socketConnected = true;

vi.mock('../../../../composables/useChatsSocket', () => ({
	getChatsSocketClient: () => (socketConnected ? socket.asClient() : null),
}));

import { useUserinfoStore } from '../../../../../userinfo/stores/userinfoStore';
import { accountService } from '../../../../api/chatSdk';
import { useChatAccountStore } from '../../../../store/chat-account';
import { useChatPreviewsStore } from '../chat-previews';

const CLIENT = {
	id: 'member-client',
	contact: {
		sub: 'client-1',
		iss: 'telegram',
	},
};

// a thread's newest message as the threads endpoint returns it
const restMessage = (id: string, seq: number, overrides: object = {}) => ({
	id,
	seq: String(seq),
	type: 1,
	body: `text of ${id}`,
	createdAt: String(seq * 1000),
	sender: CLIENT,
	...overrides,
});

// a thread as `fetchThreads` returns it
const thread = (
	id: string,
	lastMsg?: object,
	unreadCount = 0,
): Record<string, unknown> => ({
	id,
	lastMsg,
	unreadCount,
	members: [
		CLIENT,
	],
});

// a message as the socket pushes it
const socketMessage = (
	id: string,
	seq: number,
	overrides: object = {},
	threadId = 't1',
) => ({
	id,
	threadId,
	seq,
	type: 'text',
	body: `text of ${id}`,
	createdAt: seq * 1000,
	sender: CLIENT,
	...overrides,
});

/** The threads endpoint holds these threads, and answers for the ids asked. */
const serveThreads = (...threads: Record<string, unknown>[]) => {
	fetchThreadsMock.mockImplementation(async ({ ids }: { ids: string[] }) => ({
		items: threads.filter((served) => ids.includes(served.id as string)),
	}));
};

describe('chat-previews store', () => {
	beforeEach(() => {
		fetchThreadsMock.mockReset();
		socket = createFakeChatsSocketClient();
		socketConnected = true;
		setActivePinia(
			createTestingPinia({
				stubActions: false,
				createSpy: vi.fn,
			}),
		);
	});

	describe('seeding', () => {
		it('reads every newly listed chat in one request', async () => {
			serveThreads(
				thread('t1', restMessage('m1', 1)),
				thread('t2', restMessage('m2', 2)),
			);
			const store = useChatPreviewsStore();

			store.sync([
				't1',
				't2',
			]);
			await flushPromises();

			expect(fetchThreadsMock).toHaveBeenCalledExactlyOnceWith({
				ids: [
					't1',
					't2',
				],
				size: 2,
			});
			expect(store.lastMessages.t1).toEqual({
				id: 'm1',
				body: 'text of m1',
				at: 1000,
				senderContact: CLIENT.contact,
			});
			expect(store.lastMessages.t2?.id).toBe('m2');
		});

		it('reads a long list a page at a time', async () => {
			const threadIds = Array.from(
				{
					length: 150,
				},
				(_unused, index) => `t${index}`,
			);
			serveThreads(...threadIds.map((threadId) => thread(threadId)));
			const store = useChatPreviewsStore();

			store.sync(threadIds);
			await flushPromises();

			expect(
				fetchThreadsMock.mock.calls.map(([params]) => params.ids.length),
			).toEqual([
				100,
				50,
			]);
		});

		it('reads a chat the answer left out again on the next sync', async () => {
			serveThreads(thread('t1', restMessage('m1', 1)));
			const store = useChatPreviewsStore();
			store.sync([
				't1',
				't2',
			]);
			await flushPromises();
			fetchThreadsMock.mockClear();

			store.sync([
				't1',
				't2',
				't3',
			]);
			await flushPromises();

			expect(fetchThreadsMock).toHaveBeenCalledExactlyOnceWith({
				ids: [
					't2',
					't3',
				],
				size: 2,
			});
		});

		it('does not read a chat again while it stays listed', async () => {
			serveThreads(thread('t1', restMessage('m1', 1)));
			const store = useChatPreviewsStore();
			store.sync([
				't1',
			]);
			await flushPromises();

			store.sync([
				't1',
			]);
			await flushPromises();

			expect(fetchThreadsMock).toHaveBeenCalledOnce();
		});

		it('shows a system notice as the last message, without text', async () => {
			serveThreads(
				thread(
					't1',
					restMessage('m1', 1, {
						type: 4,
						body: '',
						system: {
							type: 'transferred',
						},
					}),
				),
			);
			const store = useChatPreviewsStore();

			store.sync([
				't1',
			]);
			await flushPromises();

			expect(store.lastMessages.t1?.id).toBe('m1');
			expect(store.lastMessages.t1?.body).toBeUndefined();
		});

		it('leaves the chat without a last message when the read fails, and retries on the next sync', async () => {
			fetchThreadsMock.mockRejectedValueOnce(new Error('offline'));
			const store = useChatPreviewsStore();
			store.sync([
				't1',
			]);
			await flushPromises();
			expect(store.lastMessages.t1).toBeUndefined();

			serveThreads(thread('t1', restMessage('m1', 1)));
			store.sync([
				't1',
			]);
			await flushPromises();

			expect(store.lastMessages.t1?.id).toBe('m1');
		});

		it('waits for the chats socket before it reads', async () => {
			socketConnected = false;
			const store = useChatPreviewsStore();

			store.sync([
				't1',
			]);
			await flushPromises();

			expect(fetchThreadsMock).not.toHaveBeenCalled();
		});
	});

	describe('unread', () => {
		it('holds no unread data before the chats are read', () => {
			const store = useChatPreviewsStore();

			expect(store.hasUnreadData).toBe(false);
			expect(store.isUnread('t1')).toBe(false);
		});

		it('takes each chat’s unread count from the server', async () => {
			await useChatAccountStore().load();
			serveThreads(
				thread('t1', restMessage('m1', 1), 2),
				thread('t2', restMessage('m2', 2), 0),
			);
			const store = useChatPreviewsStore();

			store.sync([
				't1',
				't2',
			]);
			await flushPromises();

			expect(store.hasUnreadData).toBe(true);
			expect(store.unreadByThread).toEqual({
				t1: 2,
				t2: 0,
			});
			expect(store.isUnread('t1')).toBe(true);
			expect(store.isUnread('t2')).toBe(false);
		});

		it('counts a live message from the client as unread', async () => {
			await useChatAccountStore().load();
			serveThreads(thread('t1', restMessage('m1', 1), 0));
			const store = useChatPreviewsStore();
			store.sync([
				't1',
			]);
			await flushPromises();

			socket.emit(ChatsSocketMessage.ThreadMessage, socketMessage('m2', 2));

			expect(store.unreadByThread.t1).toBe(1);
		});

		it('holds the counts until the agent’s account is known, so the agent’s own messages never count', async () => {
			serveThreads(thread('t1', restMessage('m1', 1), 2));
			const store = useChatPreviewsStore();
			store.sync([
				't1',
			]);
			await flushPromises();

			expect(store.isUnread('t1')).toBe(false);

			await useChatAccountStore().load();

			expect(store.isUnread('t1')).toBe(true);
		});

		it('knows the agent by the user id before the account answers', async () => {
			vi.mocked(accountService.getAccount).mockReturnValueOnce(
				new Promise(() => {}),
			);
			void useChatAccountStore().load();
			useUserinfoStore().userId = '42';
			serveThreads(thread('t1', restMessage('m1', 1), 2));
			const store = useChatPreviewsStore();

			store.sync([
				't1',
			]);
			await flushPromises();

			expect(store.isUnread('t1')).toBe(true);
		});

		it('does not read the chats again when the account names the same agent', async () => {
			useUserinfoStore().userId = '42';
			serveThreads(thread('t1', restMessage('m1', 1), 2));
			const store = useChatPreviewsStore();
			store.sync([
				't1',
			]);
			await flushPromises();

			await useChatAccountStore().load();
			await flushPromises();

			expect(fetchThreadsMock).toHaveBeenCalledOnce();
			expect(store.isUnread('t1')).toBe(true);
		});

		it('drops the unread count once the agent read the chat', async () => {
			serveThreads(thread('t1', restMessage('m1', 1), 3));
			const store = useChatPreviewsStore();
			store.sync([
				't1',
			]);
			await flushPromises();

			store.applyRead('t1');

			expect(store.isUnread('t1')).toBe(false);
		});
	});

	describe('socket', () => {
		const listedChat = async () => {
			serveThreads(thread('t1', restMessage('m1', 1)));
			const store = useChatPreviewsStore();
			store.sync([
				't1',
			]);
			await flushPromises();
			return store;
		};

		it('takes a newer message for a listed chat', async () => {
			const store = await listedChat();

			socket.emit(ChatsSocketMessage.ThreadMessage, socketMessage('m2', 2));

			expect(store.lastMessages.t1).toMatchObject({
				id: 'm2',
				body: 'text of m2',
				at: 2000,
			});
		});

		it('ignores a thread the list does not show', async () => {
			const store = await listedChat();

			socket.emit(
				ChatsSocketMessage.ThreadMessage,
				socketMessage('other', 2, {}, 't9'),
			);

			expect(store.lastMessages.t9).toBeUndefined();
		});

		it('applies an edit of the last message', async () => {
			const store = await listedChat();

			socket.emit(ChatsSocketMessage.MessageEdited, {
				id: 'm1',
				threadId: 't1',
				body: 'edited',
				type: 'text',
				createdAt: 1000,
				editedAt: 5000,
			});

			expect(store.lastMessages.t1?.body).toBe('edited');
		});

		it('keeps a deleted last message in place, without its text', async () => {
			const store = await listedChat();

			socket.emit(ChatsSocketMessage.MessageDeleted, {
				id: 'm1',
				threadId: 't1',
				createdAt: 1000,
				deletedAt: 5000,
			});

			expect(store.lastMessages.t1?.id).toBe('m1');
			expect(store.lastMessages.t1?.body).toBeUndefined();
		});

		it('takes a system notice as the newest message', async () => {
			const store = await listedChat();

			socket.emit(
				ChatsSocketMessage.ThreadMessage,
				socketMessage('notice', 2, {
					type: 'system',
					system: {
						type: 'member_added',
					},
				}),
			);

			expect(store.lastMessages.t1?.id).toBe('notice');
		});

		it('keeps a socket message that beat a slow read', async () => {
			let answer: (page: unknown) => void = () => {};
			fetchThreadsMock.mockReturnValue(
				new Promise((resolve) => {
					answer = resolve;
				}),
			);
			const store = useChatPreviewsStore();
			store.sync([
				't1',
			]);
			socket.emit(ChatsSocketMessage.ThreadMessage, socketMessage('m2', 2));

			answer({
				items: [
					thread('t1', restMessage('m1', 1)),
				],
			});
			await flushPromises();

			expect(store.lastMessages.t1?.id).toBe('m2');
		});
	});

	describe('leaving the list', () => {
		it('hides a chat that is no longer listed, and shows it again without a read if it returns', async () => {
			serveThreads(thread('t1', restMessage('m1', 1)));
			const store = useChatPreviewsStore();
			store.sync([
				't1',
			]);
			await flushPromises();

			store.sync([]);
			expect(store.lastMessages.t1).toBeUndefined();
			expect(store.isUnread('t1')).toBe(false);

			store.sync([
				't1',
			]);
			await flushPromises();

			expect(fetchThreadsMock).toHaveBeenCalledOnce();
			expect(store.lastMessages.t1?.id).toBe('m1');
		});
	});
});
