import { useTimeoutFn } from '@vueuse/core';
import type { ContactModel } from '@webitel/chat-web-sdk';
import {
	createThreadPreviews,
	type IThreadPreviews,
	THREAD_PREVIEW_FIELDS,
	type ThreadPreview,
	type ThreadPreviewsSnapshot,
} from '@webitel/chat-web-sdk';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, onScopeDispose, shallowRef, watch } from 'vue';
import { threadsService } from '../../../../../api/chatSdk';
import { getChatsSocketClient } from '../../../../../composables/useChatsSocket';
import { findClientContact } from '../../../../../scripts/findClientContact';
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
 * Client, last message and unread count of every listed chat, via chat-web-sdk
 * thread previews (ADR-0038). Apart from chat sessions, which hold history and
 * live by their own rule (ADR-0007). Seeded by id, then kept by the socket.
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
	// the previews drop a thread on the agent's own leave, while its chat can
	// stay listed (post-processing): its row keeps what it last showed
	const leftRows = shallowRef<Record<string, ThreadPreview>>({});

	// The rows of the previews built before the current ones. A thread's client
	// does not change, so it shows from here until the new previews read it.
	const earlierRows = shallowRef<ThreadPreviewsSnapshot['byThread']>({});

	// The chats whose read is over, whether or not it brought the chat: one the
	// server left out or failed to give is not awaited any longer. Kept when the
	// previews are built again.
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
		earlierRows.value = {
			...earlierRows.value,
			...leftRows.value,
			...snapshot.value?.byThread,
		};
		snapshot.value = null;
		leftRows.value = {};
	}

	const rowOf = (threadId: string) =>
		snapshot.value?.byThread[threadId] ?? leftRows.value[threadId];

	/** Keeps the rows of listed chats the previews just dropped. */
	function setSnapshot(next: ThreadPreviewsSnapshot) {
		const dropped = Object.values(snapshot.value?.byThread ?? {}).filter(
			({ threadId }) =>
				!next.byThread[threadId] &&
				chatsStore.listedThreadIds.includes(threadId),
		);
		if (dropped.length) {
			leftRows.value = {
				...leftRows.value,
				...Object.fromEntries(
					dropped.map((row) => [
						row.threadId,
						row,
					]),
				),
			};
		}
		snapshot.value = next;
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
			finishLoading(threadIds);
		} catch {
			// the chat is still awaited while a retry is ahead
			if (!retryOnFailure) finishLoading(threadIds);
			else if (!retry.isPending.value) retry.start();
		}
	}

	/** Reads listed chats not read yet; ones known only from the socket have no members. */
	function seed({ retryOnFailure = true } = {}) {
		if (!previews) return;
		const unheld = chatsStore.listedThreadIds.filter(
			(threadId) => rowOf(threadId)?.members === undefined,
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
			const unsubscribe = next.subscribe(() => setSnapshot(next.getSnapshot()));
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
		(listed) => {
			leftRows.value = Object.fromEntries(
				Object.entries(leftRows.value).filter(([threadId]) =>
					listed.includes(threadId),
				),
			);
			seed();
		},
	);

	onScopeDispose(stop);

	/** The thread's newest message as the row shows it. */
	function lastMessage(threadId: string): LastMessage | undefined {
		const newest = rowOf(threadId)?.lastMessage;
		return newest && toLastMessage(newest);
	}

	/** The chat's members; `undefined` until the chat has been read from the server. */
	const members = (threadId: string) =>
		rowOf(threadId)?.members ?? earlierRows.value[threadId]?.members;

	/** The chat's client; `undefined` until the chat has been read from the server. */
	function client(threadId: string): ContactModel | undefined {
		return findClientContact(members(threadId));
	}

	/** `undefined` until the chat has been read from the server. */
	function unreadCount(threadId: string): number | undefined {
		return rowOf(threadId)?.unreadCount;
	}

	const isUnread = (threadId: string) => (unreadCount(threadId) ?? 0) > 0;

	/** Whether the chat's client may still come; never for a chat without a thread. */
	const isLoading = (threadId: string) =>
		Boolean(threadId) &&
		!members(threadId) &&
		!loadFinishedIds.value.has(threadId);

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
