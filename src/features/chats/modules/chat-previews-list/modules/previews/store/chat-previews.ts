import { useTimeoutFn } from '@vueuse/core';
import {
	createThreadPreviews,
	type IThread,
	type IThreadPreviews,
	THREAD_PREVIEW_FIELDS,
	type ThreadPreviewsSnapshot,
} from '@webitel/chat-web-sdk';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, onScopeDispose, shallowRef, watch } from 'vue';

import { threadsService } from '../../../../../api/chatSdk';
import { getChatsSocketClient } from '../../../../../composables/useChatsSocket';
import type { ChatHeader } from '../../../../../scripts/toChatHeader';
import { toThreadHeader } from '../../../../../scripts/toThreadHeader';
import { useChatAccountStore } from '../../../../../store/chat-account';
import { useChatsStore } from '../../../../../store/chats';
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
 * What an item shows of every listed chat (client, queue, last message, unread
 * count), via chat-web-sdk thread previews (ADR-0038). Apart from chat sessions, which hold history and live
 * by their own rule (ADR-0007). Seeded by id and by the list's pages, then kept
 * by the socket.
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
		} catch {
			if (retryOnFailure && !retry.isPending.value) retry.start();
		}
	}

	/** Whether the server has returned the thread; a socket event brings no members. */
	function hasThreadData(threadId: string) {
		return snapshot.value?.byThread[threadId]?.members !== undefined;
	}

	/** Reads the listed chats the server has not returned yet. */
	function seed({ retryOnFailure = true } = {}) {
		if (!previews) return;
		const unheld = chatsStore.listedThreadIds.filter(
			(threadId) => !hasThreadData(threadId),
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

	/** The client's name and the queue as the item shows them. */
	function header(threadId: string): ChatHeader {
		return toThreadHeader(snapshot.value?.byThread[threadId] ?? {});
	}

	/** The thread's newest message as the item shows it. */
	function lastMessage(threadId: string): LastMessage | undefined {
		const newest = snapshot.value?.byThread[threadId]?.lastMessage;
		return newest && toLastMessage(newest);
	}

	/** `undefined` until the chat has been read from the server. */
	function unreadCount(threadId: string): number | undefined {
		return snapshot.value?.byThread[threadId]?.unreadCount;
	}

	const isUnread = (threadId: string) => (unreadCount(threadId) ?? 0) > 0;

	/**
	 * Every thread the server has returned, newest last message first; chat-web-sdk
	 * keeps it from the socket. Holds threads beyond the list too: internal
	 * chats, snoozed ones, threads on pages not loaded yet. One only heard of from
	 * the socket waits for its read, as its item would have no name.
	 */
	const order = computed(() =>
		(snapshot.value?.order ?? []).filter(hasThreadData),
	);

	/** Whether any listed chat's unread count has been read. */
	// KNOWN-ISSUE(KI-68, WS-218): an empty answer keeps the filter hidden
	const hasUnreadData = computed(() =>
		chatsStore.listedThreadIds.some(
			(threadId) => unreadCount(threadId) !== undefined,
		),
	);

	/**
	 * Takes a page of threads the list has read. Those held already are skipped:
	 * the page may be older than a read, and would bring the unread count back.
	 */
	function seedThreads(threads: IThread[]) {
		previews?.seed(threads.filter(({ id }) => !hasThreadData(id)));
	}

	/** Drops the unread count locally up to `upToSeq` (all when omitted); sends nothing. */
	function applyRead(threadId: string, upToSeq?: number) {
		previews?.applyRead(threadId, upToSeq);
	}

	return {
		// getters
		hasUnreadData,
		order,

		// actions
		seedThreads,
		header,
		lastMessage,
		unreadCount,
		isUnread,
		applyRead,
	};
});

if (import.meta.hot) {
	import.meta.hot.accept(
		acceptHMRUpdate(useChatPreviewsStore, import.meta.hot),
	);
}
