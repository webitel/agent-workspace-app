import {
	createThreadPreviews,
	type IThreadPreviews,
	type ThreadPreviewsSnapshot,
} from '@webitel/chat-web-sdk';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, onScopeDispose, shallowRef, watch } from 'vue';

import { useUserinfoStore } from '../../../../userinfo/stores/userinfoStore';
import { threadsService } from '../../../api/chatSdk';
import { getChatsSocketClient } from '../../../composables/useChatsSocket';
import { toSelfContact } from '../../../scripts/toSelfContact';
import { useChatAccountStore } from '../../../store/chat-account';
import { toLastMessage } from '../scripts/toLastMessage';
import type { LastMessage } from '../types/ChatPreview.types';

const NO_THREADS: ReadonlySet<string> = new Set();

/** The threads API answers at most 100 threads per read (`size` <= 100). */
const SEED_PAGE_SIZE = 100;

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
	const accountStore = useChatAccountStore();
	const userinfoStore = useUserinfoStore();

	// who the agent is: the previews tell their own messages apart by it, so
	// they do not count as unread. Known from the user id before the chat
	// account answers, which names the same contact
	const self = computed(() =>
		toSelfContact({
			account: accountStore.account,
			webitelUserId: userinfoStore.userId,
		}),
	);
	const selfKey = computed(() =>
		self.value ? `${self.value.iss}|${self.value.sub}` : '',
	);

	// the SDK's own snapshot: a new object only after something changed
	const snapshot = shallowRef<ThreadPreviewsSnapshot | null>(null);
	// threads the list is showing: the socket carries every thread the agent is
	// in, and only these are worth showing
	const tracked = shallowRef<ReadonlySet<string>>(NO_THREADS);

	let previews: IThreadPreviews | null = null;
	let stopFollowing: (() => void) | null = null;
	// the threads asked for and not answered yet, by the current previews
	let requested = new Set<string>();

	function stop() {
		stopFollowing?.();
		previews?.dispose();
		stopFollowing = null;
		previews = null;
		snapshot.value = null;
		requested = new Set();
	}

	/** Whether the previews hold a thread as the server answered for it. */
	const isHeld = (current: IThreadPreviews, threadId: string) =>
		current.getSnapshot().byThread[threadId]?.unreadCount !== undefined;

	/**
	 * Reads the listed chats the previews do not hold yet, a page at a time.
	 * A chat the answer leaves out, or a page that fails, is read again the
	 * next time the list changes; its row shows nothing meanwhile.
	 */
	function seed(threadIds: Iterable<string>) {
		const current = previews;
		if (!current) return;
		const inFlight = requested;
		const unread = [
			...threadIds,
		].filter(
			(threadId) => !isHeld(current, threadId) && !inFlight.has(threadId),
		);
		for (const page of toPages(unread)) {
			for (const threadId of page) inFlight.add(threadId);
			threadsService
				.fetchThreads({
					ids: page,
					size: page.length,
				})
				.then(({ items = [] }) => {
					// rebuilt meanwhile: the new previews read for themselves
					if (current === previews) current.seed(items);
				})
				.catch(() => {
					// not held, so the next change of the list asks again
				})
				.finally(() => {
					for (const threadId of page) inFlight.delete(threadId);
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
				self: self.value,
				threadsService,
			});
			previews = next;
			snapshot.value = next.getSnapshot();
			stopFollowing = next.subscribe(() => {
				snapshot.value = next.getSnapshot();
			});
			seed(tracked.value);
		},
		{
			immediate: true,
		},
	);

	onScopeDispose(stop);

	/** Follows the chats the list shows, and reads the ones it does not hold. */
	function sync(threadIds: string[]) {
		tracked.value = new Set(threadIds);
		seed(threadIds);
	}

	/**
	 * What each listed row shows as its last message: the thread's newest,
	 * whatever it is (a system notice shows no text).
	 */
	const lastMessages = computed(() => {
		const byThread: Record<string, LastMessage> = {};
		for (const threadId of tracked.value) {
			const newest = snapshot.value?.byThread[threadId]?.lastMessage;
			if (newest) byThread[threadId] = toLastMessage(newest);
		}
		return byThread;
	});

	/**
	 * Unread messages per listed chat, from the server and counted on from live
	 * messages. A chat missing here has no count yet. None while it is not known
	 * who the agent is: the previews could not tell the agent's own messages
	 * apart, and would count them as unread.
	 */
	const unreadByThread = computed(() => {
		const byThread: Record<string, number> = {};
		if (!self.value) return byThread;
		for (const threadId of tracked.value) {
			const unreadCount = snapshot.value?.byThread[threadId]?.unreadCount;
			if (unreadCount !== undefined) byThread[threadId] = unreadCount;
		}
		return byThread;
	});
	const hasUnreadData = computed(
		() => Object.keys(unreadByThread.value).length > 0,
	);

	const isUnread = (threadId: string) =>
		(unreadByThread.value[threadId] ?? 0) > 0;

	/**
	 * The agent read a chat up to `upToSeq` (all of it when omitted): its
	 * unread count drops at once. Sends nothing; a chat session's timeline
	 * calls this after it sent the read.
	 */
	function applyRead(threadId: string, upToSeq?: number) {
		previews?.applyRead(threadId, upToSeq);
	}

	return {
		// state
		lastMessages,

		// getters
		unreadByThread,
		hasUnreadData,
		isUnread,

		// actions
		sync,
		applyRead,
	};
});

if (import.meta.hot) {
	import.meta.hot.accept(
		acceptHMRUpdate(useChatPreviewsStore, import.meta.hot),
	);
}
