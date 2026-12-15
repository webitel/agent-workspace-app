import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, shallowRef } from 'vue';

import { messagesService } from '../../../api/chatSdk';
import { isSelfContact } from '../../../scripts/isSelfContact';
import { useChatAccountStore } from '../../../store/chat-account';
import type { ISocketMessage } from '../../../types/ChatSession.types';
import { toLastMessage } from '../scripts/toLastMessage';
import type {
	LastMessage,
	PreviewChannel,
	PreviewClientContact,
} from '../types/ChatPreview.types';

/**
 * How many of the newest messages the seed reads. Usually the first one is the
 * answer; the rest is slack for system notices, which are not the last message
 * and can sit on top.
 */
const SEED_PAGE_SIZE = 10;

// a record per thread is reassigned, never mutated, so a thread leaves by copy
function withoutThread<Value>(
	record: Record<string, Value>,
	threadId: string,
): Record<string, Value> {
	const { [threadId]: _dropped, ...rest } = record;
	return rest;
}

/**
 * The last message of every chat in the list. Lives apart from the per-chat
 * session stores on purpose: a session exists only for a chat that was opened
 * (ADR-0007), while a chat preview must show its last message for every listed
 * chat, opened or not.
 *
 * A chat's last message comes with the chat list page that shows it, or from a
 * single history request when the page brought none (and on the Snoozed tab,
 * which reads no pages), then is kept current from the chats socket.
 */
export const useChatPreviewsStore = defineStore('chat-previews', () => {
	const accountStore = useChatAccountStore();

	// reassigned, never mutated, so shallow reactivity is enough
	const lastMessages = shallowRef<Record<string, LastMessage>>({});
	// threads the list is showing: the socket carries every thread the agent is
	// in, and only these are worth keeping
	const tracked = new Set<string>();
	const seeded = new Set<string>();

	/**
	 * Unread message count per thread. Each page of the chat list brings the
	 * server's count; between pages the socket keeps it current (ADR-0037): a new
	 * message from anyone but the agent adds one, reading the chat clears it.
	 */
	const unreadByThread = shallowRef<Record<string, number>>({});
	const hasUnreadData = computed(
		() => Object.keys(unreadByThread.value).length > 0,
	);

	// every row reads this record, so an unchanged count must not reassign it
	function setUnreadCount(threadId: string, count: number) {
		if (unreadByThread.value[threadId] === count) return;
		unreadByThread.value = {
			...unreadByThread.value,
			[threadId]: count,
		};
	}

	const isUnread = (threadId: string) =>
		(unreadByThread.value[threadId] ?? 0) > 0;

	// the chat channel per thread, as the chat list's pages bring it
	const channelByThread = shallowRef<Record<string, PreviewChannel>>({});
	// the client's contact per thread, from the members a chat list page brings
	const clientContactByThread = shallowRef<
		Record<string, PreviewClientContact>
	>({});

	function setChannel(threadId: string, channel: PreviewChannel | undefined) {
		if (!channel) return;
		channelByThread.value = {
			...channelByThread.value,
			[threadId]: channel,
		};
	}

	function setClientContact(
		threadId: string,
		clientContact: PreviewClientContact | undefined,
	) {
		if (!clientContact) return;
		clientContactByThread.value = {
			...clientContactByThread.value,
			[threadId]: clientContact,
		};
	}

	/**
	 * A message the agent did not write is one more they have not seen. Only a
	 * message new to the row counts: an edit or a repeated delivery keeps the id
	 * of the one already shown, and an edit of an older message is older than
	 * it. While the agent's account is unknown nothing is counted, so their own
	 * message never reads as unread.
	 */
	function countUnread(threadId: string, incoming: LastMessage) {
		const current = lastMessages.value[threadId];
		if (current?.id === incoming.id) return;
		if ((incoming.at ?? 0) < (current?.at ?? 0)) return;
		if (!accountStore.account?.contact?.sub) return;
		if (isSelfContact(incoming.senderContact, accountStore.account)) return;
		setUnreadCount(threadId, (unreadByThread.value[threadId] ?? 0) + 1);
	}

	/**
	 * A message replaces the stored one when it is the same message (an edit or
	 * the echo of a send) or is not older. A slow seed answering after the socket
	 * delivered something newer, and the edit of an older message, both lose.
	 */
	function keepNewest(threadId: string, incoming: LastMessage) {
		const current = lastMessages.value[threadId];
		const isNewest =
			!current ||
			current.id === incoming.id ||
			(incoming.at ?? 0) >= (current.at ?? 0);
		if (!isNewest) return;

		lastMessages.value = {
			...lastMessages.value,
			[threadId]: incoming,
		};
	}

	function receiveMessage(message: ISocketMessage) {
		const threadId = message.threadId;
		if (!threadId || !tracked.has(threadId)) return;

		const lastMessage = toLastMessage(message);
		if (!lastMessage) return;
		countUnread(threadId, lastMessage);
		keepNewest(threadId, lastMessage);
	}

	/**
	 * The last message a chat list page brought. It stands for the seed: the
	 * chat is not read from history once it has one. The thread may not be
	 * tracked yet, since the list hands its chats over after the page lands.
	 */
	function setLastMessage(
		threadId: string,
		lastMessage: LastMessage | undefined,
	) {
		if (!lastMessage) return;
		seeded.add(threadId);
		keepNewest(threadId, lastMessage);
	}

	async function seed(threadId: string) {
		if (seeded.has(threadId)) return;
		seeded.add(threadId);

		try {
			const page = await messagesService.fetchMessageHistory(threadId, {
				size: SEED_PAGE_SIZE,
			});
			// newest first, so the first real message is the last one
			const lastMessage = page.items
				.map((message) => toLastMessage(message))
				.find((candidate) => candidate !== undefined);
			// the chat may have left the list while the request was in flight
			if (lastMessage && tracked.has(threadId))
				keepNewest(threadId, lastMessage);
		} catch {
			// the row shows what the task carries instead; try again the next time
			// the list changes rather than hammering a failing endpoint
			seeded.delete(threadId);
		}
	}

	/**
	 * Aligns the store with the chats the list shows: drops the ones that left
	 * and seeds the ones that arrived.
	 */
	function sync(threadIds: string[]) {
		const current = new Set(threadIds);

		for (const threadId of [
			...tracked,
		]) {
			if (current.has(threadId)) continue;
			tracked.delete(threadId);
			seeded.delete(threadId);
			lastMessages.value = withoutThread(lastMessages.value, threadId);
			unreadByThread.value = withoutThread(unreadByThread.value, threadId);
			channelByThread.value = withoutThread(channelByThread.value, threadId);
			clientContactByThread.value = withoutThread(
				clientContactByThread.value,
				threadId,
			);
		}

		for (const threadId of current) {
			tracked.add(threadId);
			void seed(threadId);
		}
	}

	/**
	 * Reads every listed chat's last message again, for when the chats socket
	 * was down and may have missed some. `keepNewest` settles a read racing the
	 * socket, as it does for the first seed.
	 */
	function reseed() {
		seeded.clear();
		for (const threadId of tracked) void seed(threadId);
	}

	return {
		// state
		lastMessages,
		unreadByThread,
		channelByThread,
		clientContactByThread,

		// getters
		hasUnreadData,
		isUnread,

		// actions
		setUnreadCount,
		setChannel,
		setClientContact,
		setLastMessage,
		sync,
		receiveMessage,
		reseed,
	};
});

if (import.meta.hot) {
	import.meta.hot.accept(
		acceptHMRUpdate(useChatPreviewsStore, import.meta.hot),
	);
}
