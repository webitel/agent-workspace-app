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
import { useChatPreviewsStore } from '../modules/previews/store/chat-previews';
import { findSelfMemberId } from '../scripts/findSelfMemberId';
import type { ChatMessage, IThread } from '../types/ChatSession.types';
import { useChatAccountStore } from './chat-account';
import { disposeChatVariables } from './chat-variables';

const PAGE_SIZE = 30;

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
	// the operator's own member in this thread: which side a message is on,
	// and its delivery ticks
	const selfMemberId = computed(() =>
		findSelfMemberId({
			thread: thread.value,
			account: accountStore.account,
			webitelUserId: userinfoStore.userId,
		}),
	);
	const isLoading = ref(false);
	const error = ref<unknown>(null);
	const initialized = ref(false);

	const messages = computed(() => snapshot.value?.messages ?? NO_MESSAGES);
	const readStates = computed(() => snapshot.value?.readStates ?? {});
	const hasMore = computed(() => snapshot.value?.hasOlder ?? false);

	let timeline: IThreadTimeline | null = null;
	let stopFollowing: (() => void) | null = null;

	function follow(next: IThreadTimeline) {
		timeline = next;
		snapshot.value = next.getSnapshot();
		stopFollowing = next.subscribe(() => {
			snapshot.value = next.getSnapshot();
		});
	}

	function stopTimeline() {
		stopFollowing?.();
		timeline?.dispose();
		stopFollowing = null;
		timeline = null;
	}

	// the coordinator disposes a session whose chat left the list (ADR-0007),
	// possibly while it is still loading
	let disposed = false;
	onScopeDispose(() => {
		disposed = true;
		stopTimeline();
	});

	/**
	 * Reads the thread, then follows it: the timeline subscribes to the chats
	 * socket before its first page is read, so a message that arrives
	 * meanwhile is kept. The thread shows only once its history loaded, so a
	 * chat whose history failed offers no composer to send from.
	 */
	async function load() {
		if (initialized.value || isLoading.value) return;
		const socket = getChatsSocketClient();
		if (!socket) {
			error.value = new Error('The chats socket is not connected');
			return;
		}
		isLoading.value = true;
		error.value = null;
		try {
			// the account is read once at startup and shared: this waits for
			// that read, or asks again if it failed
			const [account, fetchedThread] = await Promise.all([
				accountStore.load(),
				threadsService.fetchThread(chatId),
			]);
			// the chat left the list meanwhile, and its store with it
			if (disposed) return;
			follow(
				createThreadTimeline({
					thread: fetchedThread,
					socket,
					// tells the operator's messages apart for the timeline's own
					// rules (reads it already has, among them); the view still
					// decides sides by `selfMemberId`
					self: account?.contact,
					pageSize: PAGE_SIZE,
					// a read drops the chat's unread count in the list at once
					previews: {
						applyRead: previewsStore.applyRead,
					},
				}),
			);
			await timeline?.load();
			// disposing it stopped the timeline already
			if (disposed) return;
			const loadError = snapshot.value?.error;
			if (loadError) throw new Error(loadError);
			thread.value = fetchedThread;
			initialized.value = true;
		} catch (err) {
			stopTimeline();
			snapshot.value = null;
			error.value = err;
		} finally {
			isLoading.value = false;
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
		} catch (err) {
			error.value = err;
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
		isLoading,
		error,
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
