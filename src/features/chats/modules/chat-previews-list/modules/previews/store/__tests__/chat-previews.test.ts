import { createTestingPinia } from '@pinia/testing';
import { flushPromises } from '@vue/test-utils';
import {
	ChatsSocketMessage,
	THREAD_PREVIEW_FIELDS,
} from '@webitel/chat-web-sdk';
import { setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';

import { createFakeChatsSocketClient } from '../../../../../../__tests__/helpers/fakeChatsSocketClient';

const fetchThreadsMock = vi.fn();

// the listed chats, as the chats store holds them; a fresh one per test, as
// the stores of earlier tests still watch theirs
const listedChats = () =>
	reactive({
		listedThreadIds: [] as string[],
	});
let chatsStore = listedChats();
vi.mock('../../../../../../store/chats', () => ({
	useChatsStore: () => chatsStore,
}));

/** The list now shows these chats. */
const list = (threadIds: string[]) => {
	chatsStore.listedThreadIds = threadIds;
};

vi.mock('../../../../../../api/chatSdk', () => ({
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

vi.mock('../../../../../../composables/useChatsSocket', () => ({
	getChatsSocketClient: () => (socketConnected ? socket.asClient() : null),
}));

import { useUserinfoStore } from '../../../../../../../userinfo/stores/userinfoStore';
import { accountService } from '../../../../../../api/chatSdk';
import { useChatAccountStore } from '../../../../../../store/chat-account';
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

const PREVIEW_FIELDS = [
	...THREAD_PREVIEW_FIELDS,
];

describe('chat-previews store', () => {
	beforeEach(() => {
		fetchThreadsMock.mockReset();
		chatsStore = listedChats();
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

			list([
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
				fields: PREVIEW_FIELDS,
			});
			expect(store.lastMessage('t1')).toEqual({
				id: 'm1',
				body: 'text of m1',
				at: 1000,
				senderContact: CLIENT.contact,
			});
			expect(store.lastMessage('t2')?.id).toBe('m2');
		});

		it('reads a long list a page at a time', async () => {
			const threadIds = Array.from(
				{
					length: 150,
				},
				(_unused, index) => `t${index}`,
			);
			serveThreads(...threadIds.map((threadId) => thread(threadId)));
			useChatPreviewsStore();

			list(threadIds);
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
			useChatPreviewsStore();
			list([
				't1',
				't2',
			]);
			await flushPromises();
			fetchThreadsMock.mockClear();

			list([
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
				fields: PREVIEW_FIELDS,
			});
		});

		it('does not read a chat again while it stays listed', async () => {
			serveThreads(thread('t1', restMessage('m1', 1)));
			useChatPreviewsStore();
			list([
				't1',
			]);
			await flushPromises();

			list([
				't1',
			]);
			await flushPromises();

			expect(fetchThreadsMock).toHaveBeenCalledOnce();
		});

		// DES-729: a row shows the last content message, never a notice
		it('shows the last content message over a system notice', async () => {
			serveThreads({
				...thread(
					't1',
					restMessage('m2', 2, {
						type: 4,
						body: '',
						system: {
							type: 'transferred',
						},
					}),
				),
				lastContentMsg: restMessage('m1', 1),
			});
			const store = useChatPreviewsStore();

			list([
				't1',
			]);
			await flushPromises();

			expect(store.lastMessage('t1')?.id).toBe('m1');
		});

		it('leaves the chat without a last message when the read fails, and retries on the next sync', async () => {
			fetchThreadsMock.mockRejectedValueOnce(new Error('offline'));
			const store = useChatPreviewsStore();
			list([
				't1',
			]);
			await flushPromises();
			expect(store.lastMessage('t1')).toBeUndefined();

			serveThreads(thread('t1', restMessage('m1', 1)));
			list([
				't1',
			]);
			await flushPromises();

			expect(store.lastMessage('t1')?.id).toBe('m1');
		});

		it('waits for the chats socket before it reads', async () => {
			socketConnected = false;
			useChatPreviewsStore();

			list([
				't1',
			]);
			await flushPromises();

			expect(fetchThreadsMock).not.toHaveBeenCalled();
		});
	});

	describe('what an item is drawn from', () => {
		it("gives the client's name and the queue of the thread", async () => {
			serveThreads({
				...thread('t1'),
				members: [
					{
						...CLIENT,
						contact: {
							...CLIENT.contact,
							username: 'john',
						},
					},
				],
				queue: {
					id: '7',
					name: 'Support',
				},
			});
			const store = useChatPreviewsStore();

			list([
				't1',
			]);
			await flushPromises();

			expect(store.header('t1')).toEqual({
				name: 'john',
				queueName: 'Support',
			});
		});

		// its item would have no name
		it('gives no place to a thread only heard of from the socket, until it is read', async () => {
			serveThreads(thread('t1', restMessage('m1', 1)));
			const store = useChatPreviewsStore();

			socket.emit(ChatsSocketMessage.ThreadMessage, socketMessage('m1', 1));
			expect(store.orderedThreadIds).toEqual([]);

			list([
				't1',
			]);
			await flushPromises();
			expect(store.orderedThreadIds).toEqual([
				't1',
			]);
		});
	});

	describe('client', () => {
		const threadWithClient = (id: string) => ({
			...thread(id, restMessage('m1', 1)),
			members: [
				{
					id: 'member-agent',
					contact: {
						sub: '42',
						iss: 'webitel',
						username: 'agent',
					},
				},
				{
					id: 'member-client',
					contact: {
						sub: '592951161',
						iss: 'telegram',
						type: 'telegram',
						username: 'irakuhar',
						name: 'Ira Kuhar',
						phone: '+380501112233',
					},
				},
			],
		});

		it('is unknown before the chat is loaded', () => {
			const store = useChatPreviewsStore();

			expect(store.isLoading('t1')).toBe(true);
			expect(store.client('t1')).toBeUndefined();
		});

		it('is not awaited for a chat without a thread', () => {
			expect(useChatPreviewsStore().isLoading('')).toBe(false);
		});

		// a read thread with no client is told apart from one not read yet
		it('stops loading even when the chat has no client', async () => {
			serveThreads({
				...thread('t1', restMessage('m1', 1)),
				members: [],
			});
			const store = useChatPreviewsStore();

			list([
				't1',
			]);
			expect(store.isLoading('t1')).toBe(true);
			await flushPromises();

			expect(store.isLoading('t1')).toBe(false);
			expect(store.client('t1')).toBeUndefined();
		});

		it('stops loading a chat the server left out', async () => {
			serveThreads();
			const store = useChatPreviewsStore();

			list([
				't1',
			]);
			expect(store.isLoading('t1')).toBe(true);
			await flushPromises();

			expect(store.isLoading('t1')).toBe(false);
		});

		it('is the thread’s client from the read of the listed chats', async () => {
			serveThreads(threadWithClient('t1'));
			const store = useChatPreviewsStore();

			list([
				't1',
			]);
			await flushPromises();

			expect(store.client('t1')).toEqual({
				sub: '592951161',
				iss: 'telegram',
				type: 'telegram',
				username: 'irakuhar',
				name: 'Ira Kuhar',
				phone: '+380501112233',
			});
		});

		// the SDK reads a chat it heard of from the socket on its own, before the
		// agent accepts it and it gets on the list
		describe('of a chat the socket told of before it was listed', () => {
			beforeEach(() => {
				vi.useFakeTimers();
			});

			afterEach(() => {
				vi.useRealTimers();
			});

			const createThread = () =>
				socket.emit(ChatsSocketMessage.ThreadCreated, {
					id: 't1',
					createdAt: 1000,
					members: [],
				});

			it.each([
				{
					event: 'a message',
					emit: () =>
						socket.emit(
							ChatsSocketMessage.ThreadMessage,
							socketMessage('m1', 1),
						),
				},
				{
					event: 'its creation',
					emit: createThread,
				},
			])('is known when the SDK read it after $event', async ({ emit }) => {
				serveThreads(threadWithClient('t1'));
				const store = useChatPreviewsStore();
				await flushPromises();
				emit();
				expect(store.isLoading('t1')).toBe(true);
				await vi.advanceTimersByTimeAsync(1000);

				list([
					't1',
				]);
				await flushPromises();

				expect(store.isLoading('t1')).toBe(false);
				expect(store.client('t1')?.username).toBe('irakuhar');
			});

			it('is read with the list when the SDK failed to read it', async () => {
				fetchThreadsMock.mockRejectedValueOnce(new Error('offline'));
				const store = useChatPreviewsStore();
				await flushPromises();
				createThread();
				await vi.advanceTimersByTimeAsync(1000);
				expect(fetchThreadsMock).toHaveBeenCalledOnce();
				expect(store.isLoading('t1')).toBe(true);

				serveThreads(threadWithClient('t1'));
				list([
					't1',
				]);
				await flushPromises();

				expect(store.isLoading('t1')).toBe(false);
				expect(store.client('t1')?.username).toBe('irakuhar');
			});
		});

		it('does not load again while the previews are built again', async () => {
			useUserinfoStore().userId = '42';
			serveThreads({
				...threadWithClient('t1'),
				queue: {
					id: '7',
					name: 'Support',
				},
			});
			const store = useChatPreviewsStore();
			list([
				't1',
			]);
			await flushPromises();

			// another agent identity rebuilds the previews; their read is pending
			fetchThreadsMock.mockReturnValueOnce(new Promise(() => {}));
			useUserinfoStore().userId = '43';
			await flushPromises();

			expect(store.unreadCount('t1')).toBeUndefined();
			expect(store.isLoading('t1')).toBe(false);
			expect(store.client('t1')?.username).toBe('irakuhar');
			expect(store.header('t1')).toEqual({
				name: 'irakuhar',
				queueName: 'Support',
			});
		});

		it('keeps loading after a failed read, while a retry is ahead', async () => {
			fetchThreadsMock.mockRejectedValueOnce(new Error('offline'));
			const store = useChatPreviewsStore();

			list([
				't1',
			]);
			await flushPromises();

			expect(fetchThreadsMock).toHaveBeenCalledOnce();
			expect(store.isLoading('t1')).toBe(true);
			expect(store.client('t1')).toBeUndefined();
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

			list([
				't1',
				't2',
			]);
			await flushPromises();

			expect(store.hasUnreadData).toBe(true);
			expect(store.unreadCount('t1')).toBe(2);
			expect(store.unreadCount('t2')).toBe(0);
			expect(store.isUnread('t1')).toBe(true);
			expect(store.isUnread('t2')).toBe(false);
		});

		it('counts a live message from the client as unread', async () => {
			await useChatAccountStore().load();
			serveThreads(thread('t1', restMessage('m1', 1), 0));
			const store = useChatPreviewsStore();
			list([
				't1',
			]);
			await flushPromises();

			socket.emit(ChatsSocketMessage.ThreadMessage, socketMessage('m2', 2));

			expect(store.unreadCount('t1')).toBe(1);
		});

		it('knows the agent by the user id before the account answers', async () => {
			vi.mocked(accountService.getAccount).mockReturnValueOnce(
				new Promise(() => {}),
			);
			void useChatAccountStore().load();
			useUserinfoStore().userId = '42';
			serveThreads(thread('t1', restMessage('m1', 1), 2));
			const store = useChatPreviewsStore();

			list([
				't1',
			]);
			await flushPromises();

			expect(store.isUnread('t1')).toBe(true);
		});

		it('does not read the chats again when the account names the same agent', async () => {
			useUserinfoStore().userId = '42';
			serveThreads(thread('t1', restMessage('m1', 1), 2));
			const store = useChatPreviewsStore();
			list([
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
			list([
				't1',
			]);
			await flushPromises();

			store.applyRead('t1');

			expect(store.isUnread('t1')).toBe(false);
		});
	});

	describe('socket', () => {
		const listedChat = async (overrides: object = {}) => {
			serveThreads({
				...thread('t1', restMessage('m1', 1)),
				...overrides,
			});
			const store = useChatPreviewsStore();
			list([
				't1',
			]);
			await flushPromises();
			return store;
		};

		it('takes a newer message for a listed chat', async () => {
			const store = await listedChat();

			socket.emit(ChatsSocketMessage.ThreadMessage, socketMessage('m2', 2));

			expect(store.lastMessage('t1')).toMatchObject({
				id: 'm2',
				body: 'text of m2',
				at: 2000,
			});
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

			expect(store.lastMessage('t1')?.body).toBe('edited');
		});

		it('keeps a deleted last message in place, without its text', async () => {
			const store = await listedChat();

			socket.emit(ChatsSocketMessage.MessageDeleted, {
				id: 'm1',
				threadId: 't1',
				createdAt: 1000,
				deletedAt: 5000,
			});

			expect(store.lastMessage('t1')?.id).toBe('m1');
			expect(store.lastMessage('t1')?.body).toBeUndefined();
		});

		// the agent's own leave drops the thread from the previews, while its
		// chat stays listed in post-processing
		describe('after the agent leaves a listed chat', () => {
			const listedChatOfKnownAgent = async () => {
				vi.mocked(accountService.getAccount).mockResolvedValueOnce({
					contact: {
						id: 'agent-contact',
						sub: '42',
						iss: 'webitel',
					},
				} as never);
				await useChatAccountStore().load();
				return listedChat({
					queue: {
						id: '7',
						name: 'Support',
					},
				});
			};

			const leave = () =>
				socket.emit(ChatsSocketMessage.MemberLeft, {
					threadId: 't1',
					contactId: 'agent-contact',
				});

			it('keeps its client, queue and last message, but not its unread count', async () => {
				const store = await listedChatOfKnownAgent();
				socket.emit(ChatsSocketMessage.ThreadMessage, socketMessage('m2', 2));
				expect(store.unreadCount('t1')).toBe(1);

				leave();

				expect(store.lastMessage('t1')?.id).toBe('m2');
				expect(store.client('t1')).toEqual(CLIENT.contact);
				expect(store.header('t1').queueName).toBe('Support');
				expect(store.isUnread('t1')).toBe(false);
			});

			it('keeps its place among the other chats', async () => {
				const store = await listedChatOfKnownAgent();
				store.seedThreads([
					thread('t0', restMessage('m0', 0.5)),
					thread('t2', restMessage('m2', 2)),
				] as never);
				const orderBeforeLeave = [
					't2',
					't1',
					't0',
				];
				expect(store.orderedThreadIds).toEqual(orderBeforeLeave);

				leave();

				// the thread is out of the previews: they hold no unread count of it
				expect(store.unreadCount('t1')).toBeUndefined();
				expect(store.orderedThreadIds).toEqual(orderBeforeLeave);
			});

			it('keeps them when a system notice comes after the leave', async () => {
				const store = await listedChatOfKnownAgent();
				leave();

				// two: the second must not keep the empty row the first one made
				for (const seq of [
					2,
					3,
				]) {
					socket.emit(
						ChatsSocketMessage.ThreadMessage,
						socketMessage(`notice-${seq}`, seq, {
							type: 'system',
							system: {
								type: 'member_removed',
							},
						}),
					);
				}

				expect(store.lastMessage('t1')?.id).toBe('m1');
				expect(store.client('t1')).toEqual(CLIENT.contact);
				expect(store.header('t1').queueName).toBe('Support');
			});
		});

		it('keeps the last message when a system notice comes', async () => {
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

			expect(store.lastMessage('t1')?.id).toBe('m1');
		});

		it('keeps a socket message that beat a slow read', async () => {
			let answer: (page: unknown) => void = () => {};
			fetchThreadsMock.mockReturnValue(
				new Promise((resolve) => {
					answer = resolve;
				}),
			);
			const store = useChatPreviewsStore();
			list([
				't1',
			]);
			socket.emit(ChatsSocketMessage.ThreadMessage, socketMessage('m2', 2));

			answer({
				items: [
					thread('t1', restMessage('m1', 1)),
				],
			});
			await flushPromises();

			expect(store.lastMessage('t1')?.id).toBe('m2');
		});
	});

	// a read that fails leaves rows empty: it is tried again, not only when the
	// list changes
	describe('a failed read', () => {
		beforeEach(() => {
			vi.useFakeTimers();
		});

		afterEach(() => {
			vi.useRealTimers();
		});

		it('is tried once more after a while', async () => {
			fetchThreadsMock.mockRejectedValueOnce(new Error('offline'));
			const store = useChatPreviewsStore();
			list([
				't1',
			]);
			await flushPromises();
			expect(store.lastMessage('t1')).toBeUndefined();

			serveThreads(thread('t1', restMessage('m1', 1)));
			await vi.advanceTimersByTimeAsync(5000);

			expect(fetchThreadsMock).toHaveBeenCalledTimes(2);
			expect(store.lastMessage('t1')?.id).toBe('m1');
		});

		it('is tried only once, so a backend that stays down is not polled', async () => {
			fetchThreadsMock.mockRejectedValue(new Error('offline'));
			useChatPreviewsStore();
			list([
				't1',
			]);
			await flushPromises();

			await vi.advanceTimersByTimeAsync(5000);
			await vi.advanceTimersByTimeAsync(5000);

			expect(fetchThreadsMock).toHaveBeenCalledTimes(2);
		});

		// otherwise the row would show a loader for good
		it('stops the loading once the retry fails too', async () => {
			fetchThreadsMock.mockRejectedValue(new Error('offline'));
			const store = useChatPreviewsStore();
			list([
				't1',
			]);
			await flushPromises();
			expect(store.isLoading('t1')).toBe(true);

			await vi.advanceTimersByTimeAsync(5000);

			expect(store.isLoading('t1')).toBe(false);
		});

		it('is read again after a reconnect', async () => {
			fetchThreadsMock.mockRejectedValue(new Error('offline'));
			const store = useChatPreviewsStore();
			list([
				't1',
			]);
			await flushPromises();
			await vi.advanceTimersByTimeAsync(5000);

			serveThreads(thread('t1', restMessage('m1', 1)));
			socket.reconnect();
			await flushPromises();

			expect(store.lastMessage('t1')?.id).toBe('m1');
		});
	});

	describe('reconnect', () => {
		// what the socket missed while it was down is re-read, and the row
		// shows the newest message, not the one it last heard of
		it('re-reads the chats with their last message after a reconnect', async () => {
			vi.useFakeTimers();
			try {
				serveThreads(thread('t1', restMessage('m1', 1)));
				const store = useChatPreviewsStore();
				list([
					't1',
				]);
				await flushPromises();

				serveThreads(thread('t1', restMessage('m3', 3), 2));
				fetchThreadsMock.mockClear();
				socket.reconnect();
				await vi.advanceTimersByTimeAsync(1000);
				await flushPromises();

				expect(fetchThreadsMock).toHaveBeenCalledWith(
					expect.objectContaining({
						ids: [
							't1',
						],
						fields: PREVIEW_FIELDS,
					}),
				);
				expect(store.lastMessage('t1')?.id).toBe('m3');
				expect(store.unreadCount('t1')).toBe(2);
			} finally {
				vi.useRealTimers();
			}
		});
	});

	describe('leaving the list', () => {
		it('does not read a chat again when it leaves the list and returns', async () => {
			serveThreads(thread('t1', restMessage('m1', 1)));
			const store = useChatPreviewsStore();
			list([
				't1',
			]);
			await flushPromises();

			list([]);
			await flushPromises();

			list([
				't1',
			]);
			await flushPromises();

			expect(fetchThreadsMock).toHaveBeenCalledOnce();
			expect(store.lastMessage('t1')?.id).toBe('m1');
		});
	});
});
