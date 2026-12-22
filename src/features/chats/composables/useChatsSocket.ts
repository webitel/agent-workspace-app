import {
	ChatsSocketMessage,
	createChatsSocketClient,
	createSocketConfig,
	type ISocketMessage,
	type SocketThreadTagsChangedEventPayload,
} from '@webitel/chat-web-sdk';
import { shallowRef } from 'vue';

import { serviceConfig } from '../api/chatSdk';

type ChatsSocketClient = ReturnType<typeof createChatsSocketClient>;

// Module-level singleton: the chats socket is one connection for the whole app.
// Thread timelines and the list's previews subscribe to the client themselves;
// the handlers here are the app's own, added before the client exists.
const client = shallowRef<ChatsSocketClient | null>(null);
const tagsChangedHandlers = new Set<
	(changed: SocketThreadTagsChangedEventPayload) => void
>();
const threadMessageHandlers = new Set<(message: ISocketMessage) => void>();
const reconnectHandlers = new Set<() => void>();

/**
 * The app's chats socket, once `connect()` built it; `null` before that and
 * after `disconnect()`. Thread timelines subscribe to it themselves.
 */
export function getChatsSocketClient(): ChatsSocketClient | null {
	return client.value;
}

/**
 * The SDK reconnects a dropped socket on its own (backoff 1s to 30s, a timeout
 * per attempt, the token read on every attempt) and keeps retrying a first
 * connect that failed; only `disconnect()` stops it. This only builds the
 * client and hands its events to the app.
 */
export function useChatsSocket() {
	async function connect(): Promise<void> {
		if (client.value) return;

		const socketConfig = createSocketConfig({
			baseUrl: import.meta.env.VITE_CHAT_WEB_SOCKET_URL,
			accessToken: () => localStorage.getItem('access-token') ?? '',
		});

		const socketClient = createChatsSocketClient({
			socketConfig,
			serviceConfig,
			// the workspace only runs in a browser, where a dead network is
			// noticed late by TCP; going offline drops the socket at once
			followBrowserNetwork: true,
		});

		socketClient.onMessage(ChatsSocketMessage.ThreadTagsChanged, (data) => {
			tagsChangedHandlers.forEach((handler) => {
				handler(data as SocketThreadTagsChangedEventPayload);
			});
		});
		socketClient.onMessage(ChatsSocketMessage.ThreadMessage, (data) => {
			threadMessageHandlers.forEach((handler) => {
				handler(data as ISocketMessage);
			});
		});
		// whatever was written while the socket was down was never pushed
		socketClient.onReconnected(() => {
			reconnectHandlers.forEach((handler) => {
				handler();
			});
		});

		client.value = socketClient;

		try {
			await socketClient.connect();
		} catch (err) {
			// the client stays: the SDK keeps retrying until it is answered
			console.error('Failed to connect chats socket', err);
		}
	}

	function disconnect(): void {
		client.value?.disconnect();
		client.value = null;
	}

	/** The agent's own tags on a thread changed: their snooze, or its end. */
	function onThreadTagsChanged(
		callback: (changed: SocketThreadTagsChangedEventPayload) => void,
	): () => void {
		tagsChangedHandlers.add(callback);
		return () => tagsChangedHandlers.delete(callback);
	}

	/** A new message in any thread the agent is in, internal ones too. */
	function onThreadMessage(
		callback: (message: ISocketMessage) => void,
	): () => void {
		threadMessageHandlers.add(callback);
		return () => threadMessageHandlers.delete(callback);
	}

	/** Called each time the socket is back after a drop, never on the first connect. */
	function onReconnected(callback: () => void): () => void {
		reconnectHandlers.add(callback);
		return () => reconnectHandlers.delete(callback);
	}

	return {
		connect,
		disconnect,
		onThreadTagsChanged,
		onThreadMessage,
		onReconnected,
	};
}
