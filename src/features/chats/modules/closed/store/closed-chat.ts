import { computed, ref, shallowRef } from 'vue';

import { defineKeyedStore } from '../../../../../app/scripts/defineKeyedStore';
import { threadsService } from '../../../api/chatSdk';
import type { ILeftThread, IMessage } from '../../../types/ChatSession.types';

const PAGE_SIZE = 30;

const closedChats = defineKeyedStore('closed-chat', (threadId: string) => {
	// shallowRef: SDK class instances carry methods — keep them out of deep proxies, reassign to update
	const thread = shallowRef<ILeftThread | null>(null);
	const messages = shallowRef<IMessage[]>([]);
	const isLoading = ref(false);
	const isNotFound = ref(false);
	const error = ref<unknown>(null);
	// keyset cursor to OLDER messages (response nextCursor.id)
	const olderCursor = ref<string | null>(null);
	const initialized = ref(false);
	// A thread handed over before the card loads (see seedClosedChat), used
	// by load() in place of the lookup when it gets no seed of its own.
	const seededThread = shallowRef<ILeftThread | null>(null);

	const hasMore = computed(() => olderCursor.value !== null);

	// Only the newest load may write, so a late answer for a superseded one
	// (the chat reopened, or seeded after a slower read began) cannot win.
	// loadMore reads belong to the load they started under.
	let latestRequest = 0;
	let pendingLoad: Promise<void> | null = null;

	/**
	 * Reads the closed chat's thread and its newest history page. A thread
	 * the table already holds goes in as `seed`, or was seeded beforehand,
	 * saving the lookup. Once loaded, a closed chat does not change, so later
	 * calls do nothing; a call while one reads joins it, unless it brings a seed.
	 */
	function load(seed?: ILeftThread): Promise<void> {
		if (initialized.value) return Promise.resolve();
		if (pendingLoad && !seed) return pendingLoad;
		const current = read(seed).finally(() => {
			if (pendingLoad === current) pendingLoad = null;
		});
		pendingLoad = current;
		return current;
	}

	async function read(seed?: ILeftThread) {
		const request = ++latestRequest;
		isLoading.value = true;
		isNotFound.value = false;
		error.value = null;
		try {
			const leftThread =
				seed ??
				seededThread.value ??
				(await threadsService.findLeftThread(threadId));
			if (request !== latestRequest) return;
			if (!leftThread) {
				isNotFound.value = true;
				return;
			}
			const page = await leftThread.fetchMessageHistory({
				size: PAGE_SIZE,
			});
			if (request !== latestRequest) return;
			// a row opened while this one was read is the one to show
			thread.value = seed ?? seededThread.value ?? leftThread;
			// API returns newest->oldest (DESC); the UI renders top->bottom with
			// newest at the bottom, so store oldest->newest (ASC)
			messages.value = [
				...page.items,
			].reverse();
			olderCursor.value = page.nextCursor?.id ?? null;
			initialized.value = true;
		} catch (err) {
			if (request !== latestRequest) return;
			error.value = err;
		} finally {
			if (request === latestRequest) isLoading.value = false;
		}
	}

	/**
	 * Shows the membership period of the table row opened last, as each has its
	 * own queue: at once on a loaded card, else once load() has read the history.
	 * A loaded history stays: it is the thread's, the same for every period.
	 */
	function showPeriod(leftThread: ILeftThread) {
		seededThread.value = leftThread;
		if (initialized.value) thread.value = leftThread;
	}

	async function loadMore() {
		if (!thread.value || !olderCursor.value || isLoading.value) return;
		const request = latestRequest;
		isLoading.value = true;
		try {
			const page = await thread.value.fetchMessageHistory({
				size: PAGE_SIZE,
				cursorId: olderCursor.value,
				cursorBefore: false, // false -> older direction
			});
			if (request !== latestRequest) return;
			// Older page is also DESC; reverse to ASC, then prepend the whole
			// (older) block ahead of the messages already in view.
			messages.value = [
				...[
					...page.items,
				].reverse(),
				...messages.value,
			];
			olderCursor.value = page.nextCursor?.id ?? null;
		} catch (err) {
			if (request !== latestRequest) return;
			error.value = err;
		} finally {
			if (request === latestRequest) isLoading.value = false;
		}
	}

	return {
		thread,
		messages,
		isLoading,
		isNotFound,
		error,
		hasMore,
		load,
		loadMore,
		showPeriod,
	};
});

// One isolated store per closed chat (namespaced by thread id). It never
// follows the socket: the agent has left, so nothing more reaches it.
export function useClosedChatStore(threadId: string) {
	return closedChats.use(threadId);
}

/**
 * Hands the table's thread to the closed chat's store, so the card, which
 * calls load() with no thread of its own, skips the lookup and shows the row
 * opened last.
 */
export function seedClosedChat(thread: ILeftThread) {
	useClosedChatStore(thread.id).showPeriod(thread);
}

export function disposeClosedChat(threadId: string) {
	closedChats.dispose(threadId);
}
