import { defineStore } from 'pinia';
import { useAgentStore } from '../../features/agent/store/agent';
import { useCallsStore } from '../../features/calls/store/calls';
import { useOutboundCallAttemptsStore } from '../../features/calls/store/outboundCallAttempts';
import { useChatsStore } from '../../features/chats/store/chats';
import { useGlobalHandlersStore } from '../../features/global-handlers/store/globalHandlers';
import { watchProcessingDisposal } from '../../features/processing/store/processing';
import { useUserStatusStore } from '../../features/user-status/store/userStatus';
import { useConnectionQualityStore } from '../../ui/header/modules/connectionQuality/store/connectionQuality';
import { useWebSocketClient } from '../api/socket/composables/useWebSocketClient';
import { WebSocketClientEvent } from '../api/socket/enums/WebSocketClientEvent.enum';
import { createSessionStep } from '../api/socket/utils/createSessionStep';

export const useWorkspaceStore = defineStore('workspace', () => {
	const { connect: connectWebSocket, on: onWebSocketEvent } =
		useWebSocketClient();

	let areCoordinatorsStarted = false;

	/**
	 * Non-fatal on purpose. A user without an agent (a supervisor or admin
	 * opening this app) would otherwise throw here, and `main.ts` aborts the
	 * whole bootstrap — including router creation — on the first rejection.
	 */
	// TECH-DEBT(TD-9): without an agent the feed is never ready
	const agentStep = createSessionStep({
		name: 'agent session',
		request: () => useAgentStore().initializeAgent(),
	});
	const callsStep = createSessionStep({
		name: 'calls',
		request: () => useCallsStore().initialize(),
	});
	const userStatusStep = createSessionStep({
		name: 'user status',
		request: () => useUserStatusStore().initialize(),
	});

	/** What lives as long as the page, whatever happens to the socket. */
	function startCoordinators() {
		if (areCoordinatorsStarted) return;
		areCoordinatorsStarted = true;

		// Processing stores, per attempt of any channel, end with their task.
		watchProcessingDisposal();
		// Chats coordinator (task feed + chats socket) needs the app socket up first.
		useChatsStore().initialize();
		useOutboundCallAttemptsStore().initialize();
		useGlobalHandlersStore().initialize();
	}

	/**
	 * Everything the app asks of a connection, at startup and after every
	 * reconnect alike. The server knows nothing of the previous connection's
	 * subscriptions, and the SDK drops their handlers when the socket closes, so a
	 * new subscription belongs here, not in a one-time `initialize` (ADR-0044).
	 */
	async function setUpSession() {
		// The task feed is agent-scoped: until the agent session exists the SDK
		// drops every channel event and `allTask()` returns an empty list, so chats
		// (and later job/task channels) see nothing at all. Must precede them.
		await agentStep.run();
		startCoordinators();
		// not awaited: the app opens without waiting for the calls
		void callsStep.run();
		await userStatusStep.run();
	}

	async function initialize() {
		// connectionQuality must subscribe before the socket connects: connect()
		// emits AfterAuth synchronously from inside its own promise, before it
		// resolves here — a subscriber registered after `await connectWebSocket()`
		// would miss that first emission and never start latency tracking.
		useConnectionQualityStore().initialize();
		// Establish the single WebSocket session for the whole app here, once.
		// Every other consumer uses getClient() (sync) and the reactive slices,
		// assuming the connection has already been brought up at this point.
		await connectWebSocket();
		// registered after the first connect, so AfterAuth here is a reconnect
		onWebSocketEvent(WebSocketClientEvent.AfterAuth, () => {
			setUpSession().catch((err) => {
				console.warn('[workspace] session setup after reconnect failed', err);
			});
		});
		await setUpSession();
	}

	return {
		initialize,
	};
});
