import {
	createThreadPreviews,
	type IThreadPreviews,
	type ThreadPreviewsSnapshot,
} from '@webitel/chat-web-sdk';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, onScopeDispose, shallowRef, watch } from 'vue';

import { threadsService } from '../../../../../api/chatSdk';
import { getChatsSocketClient } from '../../../../../composables/useChatsSocket';
import { useChatAccountStore } from '../../../../../store/chat-account';
import { useChatsStore } from '../../../../../store/chats';
import { toLastMessage } from '../scripts/toLastMessage';
import type { LastMessage } from '../types/ChatPreview.types';

/** The threads API answers at most 100 threads per read (`size` <= 100). */
const SEED_PAGE_SIZE = 100;

/** How long a failed read of listed chats waits before it is tried once more. */
const SEED_RETRY_DELAY_MS = 5000;

/**
 * What a preview is made of. Asked for by name: without `fields` the backend
 * answers a default set that leaves out `last_msg`, so a row would have no
 * last message after a reload, or keep a stale one after a reconnect.
 */
const PREVIEW_FIELDS = [
	'id',
	'lastMsg',
	'unreadCount',
	'updatedAt',
	'members',
];

/**
 * The threads service as the previews read it: every thread read, theirs and
 * the SDK's own re-reads (a thread first heard of live, all of them after a
 * reconnect), asks for the preview's fields.
 */
const previewThreadsService: Pick<
	typeof threadsService,
	'fetchThreads' | 'fetchCounters'
> = {
	fetchThreads: (params) =>
		threadsService.fetchThreads({
			fields: PREVIEW_FIELDS,
			...params,
		}),
	fetchCounters: (params) => threadsService.fetchCounters(params),
};

const toPages = (threadIds: string[]) =>
	Array.from(
		{
			length: Math.ceil(threadIds.length / SEED_PAGE_SIZE),
		},
		(_page, index) =>
			threadIds.slice(index * SEED_PAGE_SIZE, (index + 1) * SEED_PAGE_SIZE),
	);

/**
 * The last message and unread count of every chat in the list, kept by
 * chat-web-sdk's thread previews (ADR-0038). Lives apart from the per-chat
 * session stores on purpose: a session exists only for a chat that was opened
 * (ADR-0007), while a chat preview needs its row for every listed chat.
 *
 * The listed chats are read by id, in as few `fetchThreads({ ids })` as a page
 * allows; from there the previews follow the chats socket (new, edited and
 * deleted messages, reads) and re-read what the socket cannot tell, a
 * reconnect included.
 */
export const useChatPreviewsStore = defineStore('chat-previews', () => {
	const chatsStore = useChatsStore();
	const accountStore = useChatAccountStore();

	// who the agent is, as a value: the previews tell the agent's own messages
	// apart by it, so they do not count as unread
	const selfKey = computed(() => {
		const self = accountStore.selfContact;
		return self ? `${self.iss}|${self.sub}` : '';
	});

	// the SDK's own snapshot: a new object only after something changed
	const snapshot = shallowRef<ThreadPreviewsSnapshot | null>(null);

	let previews: IThreadPreviews | null = null;
	let stopFollowing: (() => void) | null = null;
	let retryTimer: ReturnType<typeof setTimeout> | undefined;

	function cancelRetry() {
		clearTimeout(retryTimer);
		retryTimer = undefined;
	}

	function stop() {
		cancelRetry();
		stopFollowing?.();
		previews?.dispose();
		stopFollowing = null;
		previews = null;
		snapshot.value = null;
	}

	/**
	 * Tries the chats not held yet once more after a failed read, so their rows
	 * do not wait for the list to change. Once: a retry that fails too waits for
	 * the next change of the list or a reconnect.
	 */
	function retryLater() {
		if (retryTimer) return;
		retryTimer = setTimeout(() => {
			retryTimer = undefined;
			seed({
				retryOnFailure: false,
			});
		}, SEED_RETRY_DELAY_MS);
	}

	/**
	 * Reads one page of listed chats into the previews. A chat the answer
	 * leaves out, or a page that fails, is not held, so a later read asks for
	 * it again; its row shows nothing meanwhile.
	 */
	async function seedPage({
		threadIds,
		retryOnFailure,
	}: {
		threadIds: string[];
		retryOnFailure: boolean;
	}) {
		try {
			const { items = [] } = await previewThreadsService.fetchThreads({
				ids: threadIds,
				size: threadIds.length,
			});
			// the previews may have been rebuilt meanwhile: the server's answer
			// holds for them too
			previews?.seed(items);
		} catch {
			if (retryOnFailure) retryLater();
		}
	}

	/**
	 * Reads the listed chats the previews do not hold yet, a page at a time. A
	 * thread they hold with an unread count was answered for; one they heard of
	 * only from the socket has none until they read it.
	 */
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

	// Built once the chats socket exists, and again only if who the agent is
	// changes: the chat account loading names the same contact as the user id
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
				threadsService: previewThreadsService,
			});
			previews = next;
			snapshot.value = next.getSnapshot();
			const unsubscribe = next.subscribe(() => {
				snapshot.value = next.getSnapshot();
			});
			// the previews re-read the chats they hold after a reconnect; the
			// ones whose read failed are not held, so they are read here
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

	// the previews follow every listed chat, whatever the search or the unread
	// filter leaves showing
	watch(
		() => chatsStore.listedThreadIds,
		() => seed(),
	);

	onScopeDispose(stop);

	/**
	 * A chat's last message as its row shows it: the thread's newest, whatever
	 * it is (a system notice shows no text).
	 */
	function lastMessage(threadId: string): LastMessage | undefined {
		const newest = snapshot.value?.byThread[threadId]?.lastMessage;
		return newest && toLastMessage(newest);
	}

	/**
	 * A chat's unread messages, from the server and counted on from live
	 * messages; `undefined` while it has not been read.
	 */
	function unreadCount(threadId: string): number | undefined {
		return snapshot.value?.byThread[threadId]?.unreadCount;
	}

	const isUnread = (threadId: string) => (unreadCount(threadId) ?? 0) > 0;

	/** Whether any listed chat's unread count has been read. */
	const hasUnreadData = computed(() =>
		chatsStore.listedThreadIds.some(
			(threadId) => unreadCount(threadId) !== undefined,
		),
	);

	/**
	 * The agent read a chat up to `upToSeq` (all of it when omitted): its
	 * unread count drops at once. Sends nothing; a chat session's timeline
	 * calls this after it sent the read.
	 */
	function applyRead(threadId: string, upToSeq?: number) {
		previews?.applyRead(threadId, upToSeq);
	}

	return {
		// getters
		hasUnreadData,

		// actions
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
