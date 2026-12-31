import { createTestingPinia } from '@pinia/testing';
import { flushPromises } from '@vue/test-utils';
import { ChatsSocketMessage } from '@webitel/chat-web-sdk';
import { getActivePinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeChatsSocketClient } from '../../__tests__/helpers/fakeChatsSocketClient';

const fetchThreadMock = vi.fn();
const fetchMessageHistoryMock = vi.fn();
const sendMessageMock = vi.fn();
const markReadMock = vi.fn();

vi.mock('../../api/chatSdk', () => ({
	accountService: {
		// every test gets this answer when it loads the chat-account store
		getAccount: vi.fn().mockResolvedValue({
			contact: {
				sub: '42',
				iss: 'webitel',
			},
		}),
	},
	threadsService: {
		fetchThread: (...args: unknown[]) => fetchThreadMock(...args),
	},
	messagesService: {},
}));

let socket = createFakeChatsSocketClient();
let socketConnected = true;

// the list's previews read the listed chats from the chats store, which a
// session does not need
vi.mock('../chats', () => ({
	useChatsStore: () => ({
		listedThreadIds: [],
	}),
}));

vi.mock('../../composables/useChatsSocket', () => ({
	getChatsSocketClient: () => (socketConnected ? socket.asClient() : null),
}));

import { useUserinfoStore } from '../../../userinfo/stores/userinfoStore';
import { accountService } from '../../api/chatSdk';
import { useChatAccountStore } from '../chat-account';
import {
	chatSessionIds,
	disposeChatSession,
	hasChatSession,
	retainChatSessions,
	useChatSessionStore,
} from '../chat-session';
import { useChatVariablesStore } from '../chat-variables';

// a history message as REST returns it: string seq and time
const message = (id: string, seq: number, body = `text of ${id}`) => ({
	id,
	threadId: 'chat-1',
	seq: String(seq),
	createdAt: String(seq * 1000),
	body,
});

// the same message as the socket pushes it: numeric seq and time
const socketMessage = (id: string, seq: number, body = `text of ${id}`) => ({
	id,
	threadId: 'chat-1',
	seq,
	createdAt: seq * 1000,
	body,
});

const thread = (overrides: object = {}) =>
	({
		id: 'chat-1',
		fetchMessageHistory: fetchMessageHistoryMock,
		sendMessage: sendMessageMock,
		markRead: markReadMock,
		...overrides,
	}) as never;

// A real File (the SDK makes a preview URL from it) whose `type` drives
// images-vs-documents classification in sendFiles.
const file = (name: string, mime: string) =>
	new File([], name, {
		type: mime,
	});

// newest first, as the history endpoint answers
const historyPage = (
	messages: ReturnType<typeof message>[],
	nextCursorId: string | null,
) => ({
	items: messages,
	nextCursor: nextCursorId
		? {
				id: nextCursorId,
			}
		: undefined,
});

/**
 * The socket's subscribers apart from any session: the list's previews follow
 * it too, once the agent's account is known, and outlive every session.
 */
const subscribersWithoutSessions = async () => {
	await useChatAccountStore().load();
	await flushPromises();
	return socket.subscriberCount();
};

const shownIds = (store: ReturnType<typeof useChatSessionStore>) =>
	store.messages.map((shown) => shown.id);

const loadedStore = async (
	messages = [
		message('m1', 1),
	],
) => {
	fetchMessageHistoryMock.mockResolvedValue(historyPage(messages, null));
	const store = useChatSessionStore('chat-1');
	await store.load();
	return store;
};

describe('chat-session store', () => {
	beforeEach(() => {
		setActivePinia(
			createTestingPinia({
				stubActions: false,
				createSpy: vi.fn,
			}),
		);
		// the session registry is module state, shared by every test
		retainChatSessions(new Set());
		socket = createFakeChatsSocketClient();
		socketConnected = true;
		fetchThreadMock.mockReset();
		fetchMessageHistoryMock.mockReset();
		sendMessageMock.mockReset();
		markReadMock.mockReset();
		fetchThreadMock.mockResolvedValue(thread());
	});

	describe('load', () => {
		it('fetches the thread, then its newest page, oldest to newest', async () => {
			fetchMessageHistoryMock.mockResolvedValue(
				historyPage(
					[
						message('m2', 2),
						message('m1', 1),
					],
					'cursor-older',
				),
			);
			const store = useChatSessionStore('chat-1');

			await store.load();

			expect(fetchThreadMock).toHaveBeenCalledWith('chat-1');
			expect(fetchMessageHistoryMock).toHaveBeenCalledWith({
				size: 30,
			});
			expect(shownIds(store)).toEqual([
				'm1',
				'm2',
			]);
			expect(store.hasMore).toBe(true);
			expect(store.initialized).toBe(true);
		});

		it('gives every message chat-web-sdk’s one shape, numeric seq and time', async () => {
			const store = await loadedStore([
				message('m1', 7),
			]);

			expect(store.messages[0]).toMatchObject({
				id: 'm1',
				seq: 7,
				createdAt: 7000,
			});
		});

		it('resolves the operator’s own member from the logged-in account', async () => {
			fetchThreadMock.mockResolvedValue(
				thread({
					members: [
						{
							id: 'm-client',
							contact: {
								sub: 'client-1',
								iss: 'telegram',
							},
						},
						{
							id: 'm-agent',
							contact: {
								sub: '42',
								iss: 'webitel',
							},
						},
					],
				}),
			);
			fetchMessageHistoryMock.mockResolvedValue(historyPage([], null));
			// the chats store loads the account at startup; the session only reads it
			await useChatAccountStore().load();
			const store = useChatSessionStore('chat-self');

			await store.load();
			await flushPromises();

			expect(store.selfMemberId).toBe('m-agent');
		});

		it('resolves the operator’s own member by the user id while the account is unknown', async () => {
			fetchThreadMock.mockResolvedValue(
				thread({
					members: [
						{
							id: 'm-colleague',
							contact: {
								sub: '7',
								iss: 'webitel',
							},
						},
						{
							id: 'm-agent',
							contact: {
								sub: '42',
								iss: 'webitel',
							},
						},
					],
				}),
			);
			fetchMessageHistoryMock.mockResolvedValue(historyPage([], null));
			// the account's request fails
			vi.mocked(accountService.getAccount).mockRejectedValueOnce(
				new Error('offline'),
			);
			useUserinfoStore().userId = '42';
			const store = useChatSessionStore('chat-self-by-user-id');

			await store.load();
			await flushPromises();

			expect(store.selfMemberId).toBe('m-agent');
		});

		// a chat offered again: they wrote in it before, and are not a member yet
		it('knows the operator by their earlier messages before they join', async () => {
			useUserinfoStore().userId = '42';
			const colleague = {
				id: 'm-colleague',
				contact: {
					sub: '7',
					iss: 'webitel',
				},
			};
			fetchThreadMock.mockResolvedValue(
				thread({
					members: [
						colleague,
					],
				}),
			);
			const store = await loadedStore([
				{
					...message('m2', 2),
					sender: colleague,
				},
				{
					...message('m1', 1),
					sender: {
						id: 'm-agent-before',
						contact: {
							sub: '42',
							iss: 'webitel',
						},
					},
				},
			] as never);

			expect(store.selfMemberId).toBe('m-agent-before');
			expect(store.historyThread?.members?.map(({ id }) => id)).toEqual([
				'm-colleague',
				'm-agent-before',
			]);
		});

		it('reports no more history when a short page has no next cursor', async () => {
			const store = await loadedStore();

			expect(store.hasMore).toBe(false);
		});

		it('is idempotent across repeated calls', async () => {
			const store = await loadedStore();

			await store.load();

			expect(fetchThreadMock).toHaveBeenCalledOnce();
		});

		it('stays uninitialized when the thread read fails', async () => {
			fetchThreadMock.mockRejectedValue(new Error('boom'));
			const store = useChatSessionStore('chat-1');

			await store.load();

			expect(store.initialized).toBe(false);
			expect(store.thread).toBeNull();
			expect(store.isLoadFailed).toBe(true);
		});

		it('stays uninitialized and leaves the socket when the history read fails', async () => {
			fetchMessageHistoryMock.mockRejectedValue(new Error('offline'));
			const store = useChatSessionStore('chat-1');
			const beforeLoad = await subscribersWithoutSessions();

			await store.load();

			expect(store.initialized).toBe(false);
			expect(socket.subscriberCount()).toBe(beforeLoad);
		});

		it('loads again after a failed load', async () => {
			fetchThreadMock.mockRejectedValueOnce(new Error('boom'));
			const store = useChatSessionStore('chat-1');
			await store.load();
			expect(store.isLoadFailed).toBe(true);
			fetchMessageHistoryMock.mockResolvedValue(
				historyPage(
					[
						message('m1', 1),
					],
					null,
				),
			);

			await store.load();

			expect(store.isLoadFailed).toBe(false);
			expect(store.initialized).toBe(true);
			expect(shownIds(store)).toEqual([
				'm1',
			]);
		});

		it('shows no thread when its history fails, so nothing offers to send', async () => {
			fetchMessageHistoryMock.mockRejectedValue(new Error('offline'));
			const store = useChatSessionStore('chat-1');

			await store.load();

			expect(store.thread).toBeNull();
		});

		it('creates no timeline for a chat disposed while its thread was read', async () => {
			let answerThread: (value: unknown) => void = () => {};
			fetchThreadMock.mockReturnValue(
				new Promise((resolve) => {
					answerThread = resolve;
				}),
			);
			const store = useChatSessionStore('chat-1');
			const beforeLoad = await subscribersWithoutSessions();
			const loading = store.load();

			disposeChatSession('chat-1');
			answerThread(thread());
			await loading;

			expect(socket.subscriberCount()).toBe(beforeLoad);
			expect(fetchMessageHistoryMock).not.toHaveBeenCalled();
		});

		it('stops the timeline of a chat disposed while its first page was read', async () => {
			let answerPage: (value: unknown) => void = () => {};
			fetchMessageHistoryMock.mockReturnValue(
				new Promise((resolve) => {
					answerPage = resolve;
				}),
			);
			const store = useChatSessionStore('chat-1');
			const beforeLoad = await subscribersWithoutSessions();
			const loading = store.load();
			await vi.waitFor(() =>
				expect(fetchMessageHistoryMock).toHaveBeenCalled(),
			);

			disposeChatSession('chat-1');
			answerPage(
				historyPage(
					[
						message('m1', 1),
					],
					null,
				),
			);
			await loading;

			expect(socket.subscriberCount()).toBe(beforeLoad);
		});

		it('knows the agent by the user id before the account answers, and never waits for it', async () => {
			markReadMock.mockResolvedValue(undefined);
			fetchThreadMock.mockResolvedValue(
				thread({
					members: [
						{
							id: 'mem-self',
							contact: {
								sub: '42',
								iss: 'webitel',
							},
						},
					],
					readStates: [
						{
							memberId: 'mem-self',
							readUpToSeq: '2',
						},
					],
				}),
			);
			// the account read never answers
			vi.mocked(accountService.getAccount).mockReturnValueOnce(
				new Promise(() => {}),
			);
			void useChatAccountStore().load();
			useUserinfoStore().userId = '42';
			const store = await loadedStore([
				message('m2', 2),
				message('m1', 1),
			]);

			await store.markRead();

			expect(markReadMock).not.toHaveBeenCalled();
		});

		it('waits for a connected chats socket', async () => {
			socketConnected = false;
			const store = useChatSessionStore('chat-1');

			await store.load();

			expect(store.initialized).toBe(false);
			expect(fetchThreadMock).not.toHaveBeenCalled();
		});

		it('keeps a message the socket delivered while the first page was in flight', async () => {
			let answer: (page: unknown) => void = () => {};
			fetchMessageHistoryMock.mockReturnValue(
				new Promise((resolve) => {
					answer = resolve;
				}),
			);
			const store = useChatSessionStore('chat-1');

			const loading = store.load();
			await flushPromises();
			socket.emit(ChatsSocketMessage.ThreadMessage, socketMessage('m2', 2));
			answer(
				historyPage(
					[
						message('m1', 1),
					],
					null,
				),
			);
			await loading;

			expect(shownIds(store)).toEqual([
				'm1',
				'm2',
			]);
		});
	});

	describe('loadMore', () => {
		it('reads the page before the oldest message shown and puts it in front', async () => {
			fetchMessageHistoryMock.mockResolvedValueOnce(
				historyPage(
					[
						message('m4', 4),
						message('m3', 3),
					],
					'cursor-older',
				),
			);
			const store = useChatSessionStore('chat-1');
			await store.load();
			fetchMessageHistoryMock.mockResolvedValueOnce(
				historyPage(
					[
						message('m2', 2),
						message('m1', 1),
					],
					null,
				),
			);

			await store.loadMore();

			expect(fetchMessageHistoryMock).toHaveBeenLastCalledWith({
				size: 30,
				cursorId: 'm3',
				cursorBefore: false,
			});
			expect(shownIds(store)).toEqual([
				'm1',
				'm2',
				'm3',
				'm4',
			]);
			expect(store.hasMore).toBe(false);
		});

		it('does nothing when there is no older history', async () => {
			const store = await loadedStore();
			fetchMessageHistoryMock.mockClear();

			await store.loadMore();

			expect(fetchMessageHistoryMock).not.toHaveBeenCalled();
		});
	});

	describe('refreshThread', () => {
		it('re-reads the thread and keeps the history', async () => {
			const store = await loadedStore();
			const refreshed = thread();
			fetchThreadMock.mockResolvedValue(refreshed);

			await store.refreshThread();

			expect(fetchThreadMock).toHaveBeenCalledTimes(2);
			expect(fetchMessageHistoryMock).toHaveBeenCalledOnce();
			expect(store.thread).toBe(refreshed);
			expect(shownIds(store)).toEqual([
				'm1',
			]);
		});

		it('finds the operator among members who joined since the chat loaded', async () => {
			useUserinfoStore().userId = '42';
			const store = await loadedStore();
			expect(store.selfMemberId).toBe('');
			fetchThreadMock.mockResolvedValue(
				thread({
					members: [
						{
							id: 'm-agent',
							contact: {
								sub: '42',
								iss: 'webitel',
							},
						},
					],
				}),
			);

			await store.refreshThread();

			expect(store.selfMemberId).toBe('m-agent');
		});

		// they left and were added again: a new membership has a new id
		it('takes the operator’s new member after they join again', async () => {
			useUserinfoStore().userId = '42';
			const agentAs = (id: string) =>
				thread({
					members: [
						{
							id,
							contact: {
								sub: '42',
								iss: 'webitel',
							},
						},
					],
				});
			fetchThreadMock.mockResolvedValue(agentAs('m-first'));
			const store = await loadedStore();
			expect(store.selfMemberId).toBe('m-first');
			fetchThreadMock.mockResolvedValue(agentAs('m-second'));

			await store.refreshThread();

			expect(store.selfMemberId).toBe('m-second');
		});

		it('does nothing before the first load', async () => {
			const store = useChatSessionStore('chat-1');

			await store.refreshThread();

			expect(fetchThreadMock).not.toHaveBeenCalled();
		});

		it('keeps the last thread when the read fails', async () => {
			const store = await loadedStore();
			const loaded = store.thread;
			fetchThreadMock.mockRejectedValue(new Error('offline'));

			await store.refreshThread();

			expect(store.thread).toBe(loaded);
		});
	});

	describe('following the thread over the socket', () => {
		it('appends a new message', async () => {
			const store = await loadedStore();

			socket.emit(ChatsSocketMessage.ThreadMessage, socketMessage('m2', 2));

			expect(shownIds(store)).toEqual([
				'm1',
				'm2',
			]);
		});

		it('ignores a message of another chat', async () => {
			const store = await loadedStore();

			socket.emit(ChatsSocketMessage.ThreadMessage, {
				...socketMessage('other', 2),
				threadId: 'chat-2',
			});

			expect(shownIds(store)).toEqual([
				'm1',
			]);
		});

		it('keeps live read positions apart from the thread', async () => {
			const store = await loadedStore();

			socket.emit(ChatsSocketMessage.MessageStatus, {
				threadId: 'chat-1',
				status: 'read',
				member: {
					id: 'm-client',
				},
				upToSeq: 1,
			});

			expect(store.readStates['m-client']?.readUpToSeq).toBe(1);
		});

		// accepting a chat whose window is open: it loaded before the agent joined
		it('finds the operator once they join the open chat', async () => {
			useUserinfoStore().userId = '42';
			const store = await loadedStore();
			fetchThreadMock.mockResolvedValue(
				thread({
					members: [
						{
							id: 'm-agent',
							contact: {
								sub: '42',
								iss: 'webitel',
							},
						},
					],
				}),
			);

			socket.emit(ChatsSocketMessage.MemberAdded, {
				threadId: 'chat-1',
			});
			await flushPromises();

			expect(store.selfMemberId).toBe('m-agent');
			expect(fetchMessageHistoryMock).toHaveBeenCalledOnce();
		});

		it('does not re-read the thread when someone joins another chat', async () => {
			await loadedStore();

			socket.emit(ChatsSocketMessage.MemberAdded, {
				threadId: 'chat-2',
			});
			await flushPromises();

			expect(fetchThreadMock).toHaveBeenCalledOnce();
		});

		it('reads the newest page again once the socket is back', async () => {
			const store = await loadedStore();
			fetchMessageHistoryMock.mockResolvedValue(
				historyPage(
					[
						message('m2', 2),
						message('m1', 1),
					],
					null,
				),
			);

			socket.reconnect();
			await flushPromises();

			expect(shownIds(store)).toEqual([
				'm1',
				'm2',
			]);
		});
	});

	describe('sendText', () => {
		it('sends the trimmed body through the thread', async () => {
			sendMessageMock.mockResolvedValue({
				id: 'm2',
			});
			const store = await loadedStore();

			await store.sendText('  hello  ');

			expect(sendMessageMock).toHaveBeenCalledWith(
				{
					body: 'hello',
				},
				expect.objectContaining({
					sendId: expect.any(String),
				}),
			);
		});

		it('shows the message at once, while it is sending', async () => {
			let confirm: (response: unknown) => void = () => {};
			sendMessageMock.mockReturnValue(
				new Promise((resolve) => {
					confirm = resolve;
				}),
			);
			const store = await loadedStore();

			const sending = store.sendText('hello');
			await flushPromises();

			expect(store.messages.at(-1)).toMatchObject({
				body: 'hello',
				status: 'sending',
			});
			confirm({
				id: 'm2',
			});
			await sending;
		});

		it('keeps a failed message on screen and resolves, so the composer clears', async () => {
			sendMessageMock.mockRejectedValue(new Error('offline'));
			const store = await loadedStore();

			await store.sendText('hello');

			expect(store.messages).toHaveLength(2);
			expect(store.messages.at(-1)).toMatchObject({
				body: 'hello',
				status: 'failed',
			});
		});

		it('does nothing for blank text', async () => {
			const store = await loadedStore();

			await store.sendText('   ');

			expect(sendMessageMock).not.toHaveBeenCalled();
		});

		it('rejects before the chat loaded, so the composer keeps the text', async () => {
			const store = useChatSessionStore('chat-1');

			await expect(store.sendText('hello')).rejects.toThrow();

			expect(sendMessageMock).not.toHaveBeenCalled();
		});
	});

	describe('sendFiles', () => {
		it('classifies an all-image batch as images', async () => {
			sendMessageMock.mockResolvedValue({
				id: 'm2',
			});
			const store = await loadedStore();
			const files = [
				file('a.png', 'image/png'),
				file('b.jpg', 'image/jpeg'),
			];

			await store.sendFiles({
				files,
				caption: 'caption',
			});

			expect(sendMessageMock).toHaveBeenCalledWith(
				{
					body: 'caption',
					attachments: {
						type: 'images',
						files,
					},
				},
				expect.anything(),
			);
		});

		it('trims the caption it sends as the body', async () => {
			sendMessageMock.mockResolvedValue({
				id: 'm2',
			});
			const store = await loadedStore();
			const files = [
				file('a.png', 'image/png'),
			];

			await store.sendFiles({
				files,
				caption: '  look at this \n',
			});

			expect(sendMessageMock).toHaveBeenCalledWith(
				expect.objectContaining({
					body: 'look at this',
				}),
				expect.anything(),
			);
		});

		it('classifies a mixed batch as documents, with no body for an empty caption', async () => {
			sendMessageMock.mockResolvedValue({
				id: 'm2',
			});
			const store = await loadedStore();
			const files = [
				file('a.png', 'image/png'),
				file('b.pdf', 'application/pdf'),
			];

			await store.sendFiles({
				files,
				caption: '',
			});

			expect(sendMessageMock).toHaveBeenCalledWith(
				{
					body: undefined,
					attachments: {
						type: 'documents',
						files,
					},
				},
				expect.anything(),
			);
		});

		it('does nothing for an empty file list', async () => {
			const store = await loadedStore();

			await store.sendFiles({
				files: [],
				caption: 'caption',
			});

			expect(sendMessageMock).not.toHaveBeenCalled();
		});

		it('rejects before the chat loaded, so the composer releases its send lock', async () => {
			const store = useChatSessionStore('chat-1');

			await expect(
				store.sendFiles({
					files: [
						file('a.png', 'image/png'),
					],
					caption: '',
				}),
			).rejects.toThrow();

			expect(sendMessageMock).not.toHaveBeenCalled();
		});
	});

	describe('retry', () => {
		it('sends a message the server never got again, in place of the failed one', async () => {
			sendMessageMock.mockRejectedValueOnce(new Error('offline'));
			const store = await loadedStore();
			await store.sendText('hello');
			const failed = store.messages.at(-1);
			if (!failed) throw new Error('no failed message');
			sendMessageMock.mockResolvedValueOnce({
				id: 'm2',
			});

			await store.retry({
				message: failed,
			});

			expect(sendMessageMock).toHaveBeenCalledTimes(2);
			expect(sendMessageMock).toHaveBeenLastCalledWith(
				{
					body: 'hello',
				},
				expect.anything(),
			);
			expect(store.messages).toHaveLength(2);
			expect(store.messages.at(-1)).toMatchObject({
				body: 'hello',
			});
			expect(store.messages.at(-1)?.status).not.toBe('failed');
		});

		it('sends a message the server could not deliver again, replacing it by reference', async () => {
			const store = await loadedStore([
				{
					...message('m1', 1, 'hello'),
					// REST's code for a text message: only kinds the timeline sends are retried
					type: 1,
					failures: [
						{
							memberId: 'client',
							error: {
								code: 'channel_unavailable',
							},
						},
					],
				} as ReturnType<typeof message>,
			]);
			const failed = store.messages.at(-1);
			if (!failed) throw new Error('no failed message');
			expect(failed.status).toBe('failed');
			sendMessageMock.mockResolvedValueOnce({
				id: 'm2',
			});

			await store.retry({
				message: failed,
			});

			expect(sendMessageMock).toHaveBeenCalledWith(
				expect.objectContaining({
					body: 'hello',
					retryOf: 'm1',
				}),
				expect.anything(),
			);
		});

		it('shows a message that failed again as failed, and rejects', async () => {
			sendMessageMock.mockRejectedValue(new Error('offline'));
			const store = await loadedStore();
			await store.sendText('hello');
			const failed = store.messages.at(-1);
			if (!failed) throw new Error('no failed message');

			await expect(
				store.retry({
					message: failed,
				}),
			).rejects.toThrow('offline');

			expect(store.messages).toHaveLength(2);
			expect(store.messages.at(-1)).toMatchObject({
				body: 'hello',
				status: 'failed',
			});
		});

		it('rejects for a message that has not failed', async () => {
			const store = await loadedStore();
			const delivered = store.messages.at(-1);
			if (!delivered) throw new Error('no message');

			await expect(
				store.retry({
					message: delivered,
				}),
			).rejects.toThrow();
		});

		it('rejects before the chat has loaded', async () => {
			const store = await loadedStore();
			const delivered = store.messages.at(-1);
			if (!delivered) throw new Error('no message');
			const unloaded = useChatSessionStore('chat-not-loaded');

			await expect(
				unloaded.retry({
					message: delivered,
				}),
			).rejects.toThrow('The chat is not loaded');
		});
	});

	describe('markRead', () => {
		it('reads the thread up to its newest message, once', async () => {
			markReadMock.mockResolvedValue(undefined);
			const store = await loadedStore([
				message('m2', 2),
				message('m1', 1),
			]);

			await store.markRead();
			await store.markRead();

			expect(markReadMock).toHaveBeenCalledOnce();
			expect(markReadMock).toHaveBeenCalledWith({
				id: 'm2',
			});
		});

		it('does nothing before the first load', async () => {
			const store = useChatSessionStore('chat-1');

			await store.markRead();

			expect(markReadMock).not.toHaveBeenCalled();
		});
	});

	describe('disposeChatSession', () => {
		it('disposes the store and clears its pinia state entry', async () => {
			await loadedStore();
			expect(getActivePinia()?.state.value['chat:chat-1']).toBeDefined();

			disposeChatSession('chat-1');

			expect(getActivePinia()?.state.value['chat:chat-1']).toBeUndefined();
		});

		it('stops following the thread over the socket', async () => {
			// the list's previews follow the socket too, and outlive a session
			useChatSessionStore('chat-1');
			const beforeLoad = socket.subscriberCount();
			await loadedStore();
			expect(socket.subscriberCount()).toBeGreaterThan(beforeLoad);

			disposeChatSession('chat-1');

			expect(socket.subscriberCount()).toBe(beforeLoad);
		});

		it("disposes the chat's variables store with it", () => {
			useChatSessionStore('chat-1');
			useChatVariablesStore('chat-1');
			expect(
				getActivePinia()?.state.value['chat-variables:chat-1'],
			).toBeDefined();

			disposeChatSession('chat-1');

			expect(
				getActivePinia()?.state.value['chat-variables:chat-1'],
			).toBeUndefined();
		});

		it('gives a fresh uninitialized store when a chat is reopened', async () => {
			const first = await loadedStore();
			expect(first.initialized).toBe(true);

			disposeChatSession('chat-1');
			const reopened = useChatSessionStore('chat-1');

			expect(reopened.initialized).toBe(false);
			expect(reopened.messages).toEqual([]);
		});
	});

	describe('session registry', () => {
		it('lists every chat that has a session', () => {
			useChatSessionStore('registry-4');

			expect(chatSessionIds()).toContain('registry-4');
			disposeChatSession('registry-4');
			expect(chatSessionIds()).not.toContain('registry-4');
		});

		it('tells whether a chat has a session, without creating one', () => {
			expect(hasChatSession('registry-1')).toBe(false);
			expect(getActivePinia()?.state.value['chat:registry-1']).toBeUndefined();

			useChatSessionStore('registry-1');

			expect(hasChatSession('registry-1')).toBe(true);
			disposeChatSession('registry-1');
			expect(hasChatSession('registry-1')).toBe(false);
		});

		it('disposes every session that is not kept', () => {
			useChatSessionStore('registry-2');
			useChatSessionStore('registry-3');

			retainChatSessions(
				new Set([
					'registry-2',
				]),
			);

			expect(hasChatSession('registry-2')).toBe(true);
			expect(hasChatSession('registry-3')).toBe(false);
			expect(getActivePinia()?.state.value['chat:registry-3']).toBeUndefined();
			disposeChatSession('registry-2');
		});
	});
});
