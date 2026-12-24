import type { createChatsSocketClient } from '@webitel/chat-web-sdk';
import { vi } from 'vitest';

type ChatsSocketClient = ReturnType<typeof createChatsSocketClient>;

type Subscriber = (payload: unknown) => void;
type ReconnectedSubscriber = (payload: { attempt: number }) => void;

/**
 * A chats socket client the test drives, shaped like chat-web-sdk's: every
 * subscriber of an event is called, and each subscription returns its own
 * unsubscribe. `emit` and `reconnect` play the server.
 */
export const createFakeChatsSocketClient = () => {
	const subscribers = new Map<string, Set<Subscriber>>();
	const reconnectedSubscribers = new Set<ReconnectedSubscriber>();

	const client = {
		connect: vi.fn().mockResolvedValue(undefined),
		disconnect: vi.fn(),
		ack: vi.fn(() => true),
		onMessage: vi.fn((name: string, subscriber: Subscriber) => {
			const eventSubscribers = subscribers.get(name) ?? new Set();
			subscribers.set(name, eventSubscribers);
			eventSubscribers.add(subscriber);
			return () => {
				eventSubscribers.delete(subscriber);
			};
		}),
		onReconnected: vi.fn((subscriber: ReconnectedSubscriber) => {
			reconnectedSubscribers.add(subscriber);
			return () => {
				reconnectedSubscribers.delete(subscriber);
			};
		}),
	};

	return {
		client,
		/** the client as the app's code takes it */
		asClient: () => client as unknown as ChatsSocketClient,
		/** the server sends `name` with `payload` (camelCase, as subscribers get it) */
		emit: (name: string, payload: unknown) => {
			for (const subscriber of [
				...(subscribers.get(name) ?? []),
			])
				subscriber(payload);
		},
		/** the socket came back after a drop */
		reconnect: (attempt = 2) => {
			for (const subscriber of [
				...reconnectedSubscribers,
			])
				subscriber({
					attempt,
				});
		},
		/** subscriptions still open, to check that a disposed session left none */
		subscriberCount: () =>
			[
				...subscribers.values(),
			].reduce((count, eventSubscribers) => count + eventSubscribers.size, 0) +
			reconnectedSubscribers.size,
	};
};
