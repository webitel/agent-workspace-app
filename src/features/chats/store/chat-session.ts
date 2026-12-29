import {
	ChatsSocketMessage,
	createThreadTimeline,
	type IThreadTimeline,
	MessageAttachmentType,
	type SocketMemberAddedEventPayload,
	type ThreadTimelineSnapshot,
} from '@webitel/chat-web-sdk';
import { computed, onScopeDispose, ref, shallowRef } from 'vue';

import { defineKeyedStore } from '../../../app/scripts/defineKeyedStore';
import { useUserinfoStore } from '../../userinfo/stores/userinfoStore';
import { threadsService } from '../api/chatSdk';
import { getChatsSocketClient } from '../composables/useChatsSocket';
import { useChatPreviewsStore } from '../modules/chat-previews-list/modules/previews/store/chat-previews';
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
	const initialized = ref(false);
	// the last load failed; the next one clears it
	const isLoadFailed = ref(false);

	const messages = computed(() => snapshot.value?.messages ?? NO_MESSAGES);
	const readStates = computed(() => snapshot.value?.readStates ?? {});
	const hasMore = computed(() => snapshot.value?.hasOlder ?? false);
	// US_30.08: where "New messages" goes and the scroll button's badge; the
	// timeline decides both from the operator's own read position (ADR-0037)
	const unreadFromId = computed(() => snapshot.value?.unreadFromId);
	const unreadCount = computed(() => snapshot.value?.unreadCount ?? 0);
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
	let unsubscribeMembers: (() => void) | null = null;
	let loading = false;
	// the coordinator disposes a session whose chat left the list (ADR-0007),
	// possibly while it is still loading
	let disposed = false;

	function stopTimeline() {
		unsubscribe?.();
		unsubscribeMembers?.();
		timeline?.dispose();
		unsubscribe = null;
		unsubscribeMembers = null;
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
		isLoadFailed.value = false;
		try {
			// KNOWN-ISSUE(KI-2, WS-218): the thread comes without `read_states`, so a
			// read chat is read again after a reload and the server answers 500
			const fetchedThread = await threadsService.fetchThread(chatId);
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
			// the operator among them: accepting a chat makes them a member
			unsubscribeMembers = socket.onMessage(
				ChatsSocketMessage.MemberAdded,
				(payload) => {
					const { threadId } = payload as SocketMemberAddedEventPayload;
					if (threadId === chatId) void refreshThread();
				},
			);
			await next.load();
			// disposing it stopped the timeline already
			if (disposed) return;
			if (snapshot.value?.error) throw new Error(snapshot.value.error);
			thread.value = fetchedThread;
			initialized.value = true;
		} catch {
			stopTimeline();
			isLoadFailed.value = true;
		} finally {
			loading = false;
		}
	}

	async function loadMore() {
		await timeline?.loadOlder();
	}

	/**
	 * Re-reads the thread alone, for a session shown again or a member who
	 * joined: the timeline kept its history and read positions current, but
	 * a member who joined since is named only by the thread. A failed read
	 * leaves the last thread on screen.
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
	 * fails stays on screen as `failed` with Retry (the SDK has shown it by the
	 * time it rejects), so this resolves and the composer clears.
	 */
	async function sendThrough(
		send: (current: IThreadTimeline) => Promise<void>,
	) {
		if (!timeline) throw new Error('The chat is not loaded');
		try {
			await send(timeline);
		} catch {
			// the timeline shows it as failed, with Retry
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

	/**
	 * Sends the files picked in the composer's "Attach files" modal, with its
	 * caption as the body. Resolves once the upload and send settle: the
	 * composer holds its Send until then, while the operator keeps typing.
	 */
	async function sendFiles({
		files,
		caption,
	}: {
		files: File[];
		caption: string;
	}) {
		if (files.length === 0) return;
		const body = caption.trim() || undefined;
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

	/**
	 * Sends a failed message again. The timeline keeps one copy: a failed
	 * attempt shows as `failed` again, and the retry rejects.
	 */
	async function retry({ message }: { message: ChatMessage }) {
		if (!timeline) throw new Error('The chat is not loaded');
		await timeline.retry(message.id);
	}

	/** The operator saw the newest message: read the thread up to it. */
	async function markRead() {
		await timeline?.markRead();
	}

	/** Whether the operator sees the newest messages: they raise no "New messages" then. */
	function setAtBottom(atBottom: boolean) {
		timeline?.setAtBottom(atBottom);
	}

	/** The operator has taken in "New messages": it goes until a new batch arrives. */
	function dismissUnread() {
		timeline?.dismissUnread();
	}

	return {
		thread,
		messages,
		readStates,
		hasMore,
		unreadFromId,
		unreadCount,
		selfMemberId,
		initialized,
		isLoadFailed,
		load,
		loadMore,
		refreshThread,
		sendText,
		sendFiles,
		retry,
		markRead,
		setAtBottom,
		dismissUnread,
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
