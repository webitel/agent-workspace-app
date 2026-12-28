import { useTimeoutFn } from '@vueuse/core';
import type { ContactModel } from '@webitel/chat-web-sdk';
import {
	createThreadPreviews,
	type IThreadPreviews,
	THREAD_PREVIEW_FIELDS,
	type ThreadPreviewsSnapshot,
} from '@webitel/chat-web-sdk';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, onScopeDispose, shallowRef, watch } from 'vue';
import { threadsService } from '../../../../../api/chatSdk';
import { getChatsSocketClient } from '../../../../../composables/useChatsSocket';
import { findClientContact } from '../../../../../scripts/findClientContact';
import { useChatAccountStore } from '../../../../../store/chat-account';
import { useChatsStore } from '../../../../../store/chats';
import type { IThread } from '../../../../../types/ChatSession.types';
import { toLastMessage } from '../scripts/toLastMessage';
import type { LastMessage } from '../types/ChatPreview.types';

/** threads API max `size` */
const SEED_PAGE_SIZE = 100;

/** wait before the one retry of a failed read */
const SEED_RETRY_DELAY_MS = 5000;

const toPages = (threadIds: string[]) =>
	Array.from(
		{
			length: Math.ceil(threadIds.length / SEED_PAGE_SIZE),
		},
		(_page, index) =>
			threadIds.slice(index * SEED_PAGE_SIZE, (index + 1) * SEED_PAGE_SIZE),
	);

/**
 * Last message and unread count of every listed chat, via chat-web-sdk thread
 * previews (ADR-0038), and its client, from the read that seeds them. Apart
 * from chat sessions, which hold history and live by their own rule (ADR-0007).
 * Seeded by id, then kept by the socket.
 */
export const useChatPreviewsStore = defineStore('chat-previews', () => {
	const chatsStore = useChatsStore();
	const accountStore = useChatAccountStore();

	// the agent's own messages do not count as unread
	const selfKey = computed(() => {
		const self = accountStore.selfContact;
		return self ? `${self.iss}|${self.sub}` : '';
	});

	const snapshot = shallowRef<ThreadPreviewsSnapshot | null>(null);

	// The client of each chat read so far, by thread. The SDK previews keep no
	// members, but the read that seeds them asks for the members anyway
	// (`THREAD_PREVIEW_FIELDS`). A thread's client does not change, so it is
	// kept even when the previews are built again.
	const clients = shallowRef<Readonly<Record<string, ContactModel>>>({});

	function keepClients(threads: IThread[]) {
		const read: Record<string, ContactModel> = {};
		for (const thread of threads) {
			const client = findClientContact(thread.members);
			if (!thread.id || !client) continue;
			// plain data: the SDK contact carries methods
			read[thread.id] = {
				name: client.name,
				username: client.username,
				sub: client.sub,
				type: client.type,
				phone: client.phone,
			};
		}
		clients.value = {
			...clients.value,
			...read,
		};
	}

	// The chats whose read is over, whether or not it brought the chat: one the
	// server left out or failed to give is not awaited any longer. Kept, like the
	// clients, when the previews are built again.
	const loadFinishedIds = shallowRef<ReadonlySet<string>>(new Set());

	function finishLoading(threadIds: string[]) {
		loadFinishedIds.value = new Set([
			...loadFinishedIds.value,
			...threadIds,
		]);
	}

	let previews: IThreadPreviews | null = null;
	let stopFollowing: (() => void) | null = null;

	// one retry; after that, the next list change or reconnect reads it
	const retry = useTimeoutFn(
		() =>
			seed({
				retryOnFailure: false,
			}),
		SEED_RETRY_DELAY_MS,
		{
			immediate: false,
		},
	);

	function stop() {
		retry.stop();
		stopFollowing?.();
		previews?.dispose();
		stopFollowing = null;
		previews = null;
		snapshot.value = null;
	}

	/** A chat left out or failed stays unheld, so a later seed asks again. */
	async function seedPage({
		threadIds,
		retryOnFailure,
	}: {
		threadIds: string[];
		retryOnFailure: boolean;
	}) {
		try {
			const { items = [] } = await threadsService.fetchThreads({
				ids: threadIds,
				size: threadIds.length,
				fields: [
					...THREAD_PREVIEW_FIELDS,
				],
			});
			previews?.seed(items);
			keepClients(items);
			finishLoading(threadIds);
		} catch {
			// the chat is still awaited while a retry is ahead
			if (!retryOnFailure) finishLoading(threadIds);
			else if (!retry.isPending.value) retry.start();
		}
	}

	/** Reads listed chats not held yet; socket-only ones have no unread count. */
	function seed({ retryOnFailure = true } = {}) {
		const held = previews?.getSnapshot().byThread;
		if (!held) return;
		const unheld = chatsStore.listedThreadIds.filter(
			(threadId) => held[threadId]?.unreadCount === undefined,
		);
		for (const page of toPages(unheld)) {
			void seedPage({
				threadIds: page,
				retryOnFailure,
			});
		}
	}

	// rebuilt only when the socket or the agent identity changes
	watch(
		() =>
			[
				getChatsSocketClient(),
				selfKey.value,
			] as const,
		([socket]) => {
			stop();
			if (!socket) return;
			const next = createThreadPreviews({
				socket,
				self: accountStore.selfContact,
				threadsService,
			});
			previews = next;
			snapshot.value = next.getSnapshot();
			const unsubscribe = next.subscribe(() => {
				snapshot.value = next.getSnapshot();
			});
			// the SDK re-reads held chats on reconnect; failed ones are read here
			const stopReadingOnReconnect = socket.onReconnected(() => seed());
			stopFollowing = () => {
				unsubscribe();
				stopReadingOnReconnect();
			};
			seed();
		},
		{
			immediate: true,
		},
	);

	// every listed chat, whatever the search or unread filter shows
	watch(
		() => chatsStore.listedThreadIds,
		() => seed(),
	);

	onScopeDispose(stop);

	/** The thread's newest message as the row shows it. */
	function lastMessage(threadId: string): LastMessage | undefined {
		const newest = snapshot.value?.byThread[threadId]?.lastMessage;
		return newest && toLastMessage(newest);
	}

	/** The chat's client; `undefined` until the chat has been read from the server. */
	function client(threadId: string): ContactModel | undefined {
		return clients.value[threadId];
	}

	/** `undefined` until the chat has been read from the server. */
	function unreadCount(threadId: string): number | undefined {
		return snapshot.value?.byThread[threadId]?.unreadCount;
	}

	const isUnread = (threadId: string) => (unreadCount(threadId) ?? 0) > 0;

	/** Whether the chat's client may still come; never for a chat without a thread. */
	const isLoading = (threadId: string) =>
		Boolean(threadId) && !loadFinishedIds.value.has(threadId);

	/** Whether any listed chat's unread count has been read. */
	// KNOWN-ISSUE(KI-68, WS-218): an empty answer keeps the filter hidden
	const hasUnreadData = computed(() =>
		chatsStore.listedThreadIds.some(
			(threadId) => unreadCount(threadId) !== undefined,
		),
	);

	/** Drops the unread count locally up to `upToSeq` (all when omitted); sends nothing. */
	function applyRead(threadId: string, upToSeq?: number) {
		previews?.applyRead(threadId, upToSeq);
	}

	return {
		// getters
		hasUnreadData,

		// actions
		lastMessage,
		client,
		unreadCount,
		isUnread,
		isLoading,
		applyRead,
	};
});

if (import.meta.hot) {
	import.meta.hot.accept(
		acceptHMRUpdate(useChatPreviewsStore, import.meta.hot),
	);
}
