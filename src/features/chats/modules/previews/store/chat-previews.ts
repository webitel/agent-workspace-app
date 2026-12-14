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

/** As many threads as one read carries (as for the snoozed ones). */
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
 * allows; from there the
 * previews follow the chats socket (new, edited and deleted messages, reads)
 * and re-read what the socket cannot tell, a reconnect included.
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
	// what each row shows as its last message. Kept apart from the previews'
	// newest message: a system notice becomes the newest, and the row keeps
	// the message before it instead
	const lastMessages = shallowRef<Record<string, LastMessage>>({});
	const seeded = new Set<string>();

	let previews: IThreadPreviews | null = null;
	let stopFollowing: (() => void) | null = null;

	function showLastMessages(next: ThreadPreviewsSnapshot) {
		let changed = false;
		const shown = {
			...lastMessages.value,
		};
		for (const threadId of tracked.value) {
			const newest = next.byThread[threadId]?.lastMessage;
			const lastMessage = newest && toLastMessage(newest);
			if (!lastMessage) continue;
			const current = shown[threadId];
			if (
				current?.id === lastMessage.id &&
				current.body === lastMessage.body &&
				current.at === lastMessage.at
			)
				continue;
			shown[threadId] = lastMessage;
			changed = true;
		}
		if (changed) lastMessages.value = shown;
	}

	function follow(next: IThreadPreviews) {
		previews = next;
		stopFollowing = next.subscribe(() => {
			snapshot.value = next.getSnapshot();
			showLastMessages(snapshot.value);
		});
		snapshot.value = next.getSnapshot();
	}

	function stop() {
		stopFollowing?.();
		previews?.dispose();
		stopFollowing = null;
		previews = null;
		snapshot.value = null;
		seeded.clear();
	}

	/**
	 * Reads one page of listed chats. A chat the answer leaves out, or a page
	 * that fails, is read again the next time the list changes rather than
	 * hammering the endpoint; its row shows nothing meanwhile.
	 */
	async function seedPage(current: IThreadPreviews, threadIds: string[]) {
		let answered: ReadonlySet<string> = NO_THREADS;
		try {
			const { items = [] } = await threadsService.fetchThreads({
				ids: threadIds,
				size: threadIds.length,
			});
			// the previews were rebuilt while the request was in flight, and
			// the new ones read for themselves
			if (current !== previews) return;
			current.seed(items);
			answered = new Set(items.map((item) => item.id));
		} catch {
			if (current !== previews) return;
		}
		for (const threadId of threadIds) {
			if (!answered.has(threadId)) seeded.delete(threadId);
		}
	}

	/** Reads the listed chats the previews do not hold yet, a page at a time. */
	async function seed(threadIds: string[]) {
		const current = previews;
		const unseeded = threadIds.filter((threadId) => !seeded.has(threadId));
		if (!current || !unseeded.length) return;
		for (const threadId of unseeded) seeded.add(threadId);
		await Promise.all(toPages(unseeded).map((page) => seedPage(current, page)));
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
			follow(
				createThreadPreviews({
					socket,
					self: self.value,
					threadsService,
				}),
			);
			void seed([
				...tracked.value,
			]);
		},
		{
			immediate: true,
		},
	);

	onScopeDispose(stop);

	/**
	 * Aligns the store with the chats the list shows: forgets the ones that
	 * left and reads the ones that arrived.
	 */
	function sync(threadIds: string[]) {
		const current = new Set(threadIds);
		let shown = lastMessages.value;
		for (const threadId of tracked.value) {
			if (current.has(threadId)) continue;
			seeded.delete(threadId);
			const { [threadId]: _dropped, ...rest } = shown;
			shown = rest;
		}
		lastMessages.value = shown;
		tracked.value = current;
		if (snapshot.value) showLastMessages(snapshot.value);
		void seed(threadIds);
	}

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
