import {
	createThreadTimeline,
	type IThreadTimeline,
	MessageAttachmentType,
	type ThreadTimelineSnapshot,
} from '@webitel/chat-web-sdk';
import { computed, onScopeDispose, ref, shallowRef } from 'vue';

import { defineKeyedStore } from '../../../app/scripts/defineKeyedStore';
import { useUserinfoStore } from '../../userinfo/stores/userinfoStore';
import { threadsService } from '../api/chatSdk';
import { getChatsSocketClient } from '../composables/useChatsSocket';
import { useChatPreviewsStore } from '../modules/chat-list/modules/previews/store/chat-previews';
import { findSelfMemberId } from '../scripts/findSelfMemberId';
import type { ChatMessage, IThread } from '../types/ChatSession.types';
import { useChatAccountStore } from './chat-account';
import { disposeChatVariables } from './chat-variables';

const PAGE_SIZE = 30;

/**
 * The thread as its timeline starts from. `GET /threads/{id}` answers without
 * `read_states`, and the timeline would then not know the agent already read
 * the newest message: it reads it again, which the server refuses (500). The
 * thread list's default answer carries them, so they are read from there
 * alongside; if that read fails the chat still opens, as it did without them.
 */
async function fetchThreadWithReadStates(threadId: string) {
	const [thread, listed] = await Promise.all([
		threadsService.fetchThread(threadId),
		threadsService
			.fetchThreads({
				ids: [
					threadId,
				],
				size: 1,
			})
			.catch(() => undefined),
	]);
	if (!thread.readStates?.length) {
		thread.readStates = listed?.items?.[0]?.readStates;
	}
	return thread;
}

const NO_MESSAGES: readonly ChatMessage[] = Object.freeze([]);

// One store per chat; a chat has a session exactly while it has one here.
//
// The messages are chat-web-sdk's thread timeline (ADR-0037): it loads and
// pages the history, applies every socket event of the thread (new messages,
// edits, deletions, reactions, read positions), sends optimistically and
// catches up after a dropped socket. The store mirrors its snapshot into Vue.
const chatSessions = defineKeyedStore('chat', (chatId: string) => {
	// shallowRef: SDK class instances carry methods — keep them out of deep proxies, reassign to update
	const thread = shallowRef<IThread | null>(null);
	// the timeline's own snapshot: a new object only after something changed
	const snapshot = shallowRef<ThreadTimelineSnapshot | null>(null);
	const accountStore = useChatAccountStore();
	const userinfoStore = useUserinfoStore();
	const previewsStore = useChatPreviewsStore();
	const initialized = ref(false);

	const messages = computed(() => snapshot.value?.messages ?? NO_MESSAGES);
	const readStates = computed(() => snapshot.value?.readStates ?? {});
	const hasMore = computed(() => snapshot.value?.hasOlder ?? false);
	// the operator's own member in this thread: which side a message is on,
	// and its delivery ticks. The timeline finds it among the members it was
	// built with; one who joined since is found in the re-read thread
	const selfMemberId = computed(
		() =>
			snapshot.value?.selfMemberId ||
			findSelfMemberId({
				thread: thread.value,
				account: accountStore.account,
				webitelUserId: userinfoStore.userId,
			}),
	);

	let timeline: IThreadTimeline | null = null;
	let unsubscribe: (() => void) | null = null;
	let loading = false;
	// the coordinator disposes a session whose chat left the list (ADR-0007),
	// possibly while it is still loading
	let disposed = false;

	function stopTimeline() {
		unsubscribe?.();
		timeline?.dispose();
		unsubscribe = null;
		timeline = null;
		snapshot.value = null;
	}

	onScopeDispose(() => {
		disposed = true;
		stopTimeline();
	});

	/**
	 * Reads the thread, then follows it: the timeline subscribes to the chats
	 * socket before its first page is read, so a message that arrives
	 * meanwhile is kept. The thread shows only once its history loaded, so a
	 * chat whose history failed offers no composer to send from; the next
	 * `load()` tries again.
	 */
	async function load() {
		const socket = getChatsSocketClient();
		if (initialized.value || loading || !socket) return;
		loading = true;
		try {
			const fetchedThread = await fetchThreadWithReadStates(chatId);
			if (disposed) return;
			const next = createThreadTimeline({
				thread: fetchedThread,
				socket,
				// who the operator is, for the timeline's own rules (reads it
				// already has, among them); known from the user id before the
				// chat account answers, so the chat never waits for it
				self: accountStore.selfContact,
				pageSize: PAGE_SIZE,
				// a read drops the chat's unread count in the list at once
				previews: {
					applyRead: previewsStore.applyRead,
				},
			});
			timeline = next;
			snapshot.value = next.getSnapshot();
			unsubscribe = next.subscribe(() => {
				snapshot.value = next.getSnapshot();
			});
			await next.load();
			// disposing it stopped the timeline already
			if (disposed) return;
			if (snapshot.value?.error) throw new Error(snapshot.value.error);
			thread.value = fetchedThread;
			initialized.value = true;
		} catch {
			stopTimeline();
		} finally {
			loading = false;
		}
	}

	async function loadMore() {
		await timeline?.loadOlder();
	}

	/**
	 * Re-reads the thread alone, for a session shown again: the timeline kept
	 * its history and read positions current, but a member who joined since
	 * is named only by the thread. A failed read leaves the last thread on
	 * screen.
	 */
	async function refreshThread() {
		if (!initialized.value) return;
		try {
			thread.value = await threadsService.fetchThread(chatId);
		} catch {
			// the last thread stays on screen
		}
	}

	/**
	 * Sends through the timeline, which shows the message at once. A send that
	 * fails is taken off the screen again and rejects, so the composer keeps
	 * the text: there is no retry in the UI yet (DES-782). Rejects as well
	 * before the chat loaded: there is nothing to send through.
	 */
	async function sendThrough(
		send: (current: IThreadTimeline) => Promise<void>,
	) {
		const current = timeline;
		if (!current) throw new Error('The chat is not loaded');
		const shownBefore = new Set(current.getSnapshot().messages);
		try {
			await send(current);
		} catch (err) {
			for (const message of current.getSnapshot().messages) {
				if (!shownBefore.has(message) && message.status === 'failed') {
					current.discardUnsent(message.id);
				}
			}
			throw err;
		}
	}

	async function sendText(text: string) {
		const body = text.trim();
		if (!body) return;
		await sendThrough((current) =>
			current.send({
				body,
			}),
		);
	}

	async function sendFiles(files: File[], body?: string) {
		if (files.length === 0) return;
		// The SDK tags one attachment kind per send; treat the batch as images
		// only when every file is an image, otherwise send them as documents.
		const type = files.every((file) => file.type.startsWith('image/'))
			? MessageAttachmentType.Images
			: MessageAttachmentType.Documents;
		await sendThrough((current) =>
			current.send({
				body,
				attachments: {
					type,
					files,
				},
			}),
		);
	}

	/** The operator saw the newest message: read the thread up to it. */
	async function markRead() {
		await timeline?.markRead();
	}

	return {
		thread,
		messages,
		readStates,
		hasMore,
		selfMemberId,
		initialized,
		load,
		loadMore,
		refreshThread,
		sendText,
		sendFiles,
		markRead,
	};
});

// One isolated store per chat (namespaced by chatId). Coordinator owns its
// lifecycle, not components — a minimized chat outlives its unmounted component,
// and a listed chat's session outlives its window (ADR-0007).
export function useChatSessionStore(chatId: string) {
	return chatSessions.use(chatId);
}

/** Whether a chat has a session, without creating one. */
export function hasChatSession(chatId: string) {
	return chatSessions.has(chatId);
}

/** Every chat that has a session. */
export function chatSessionIds() {
	return chatSessions.keys();
}

export function disposeChatSession(chatId: string) {
	chatSessions.dispose(chatId);
	disposeChatVariables(chatId);
}

/**
 * Disposes every session whose chat is not in `keep`. Which chats keep one is
 * the coordinator's call (ADR-0007); this only carries it out.
 */
export function retainChatSessions(keep: ReadonlySet<string>) {
	for (const chatId of chatSessionIds()) {
		if (!keep.has(chatId)) disposeChatSession(chatId);
	}
}
