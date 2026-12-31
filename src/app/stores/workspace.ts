import { defineStore } from 'pinia';
import { useAgentStore } from '../../features/agent/store/agent';
import { useCallsStore } from '../../features/calls/store/calls';
import { useOutboundCallAttemptsStore } from '../../features/calls/store/outboundCallAttempts';
import { useChatsStore } from '../../features/chats/store/chats';
import { useGlobalHandlersStore } from '../../features/global-handlers/store/globalHandlers';
import { watchProcessingDisposal } from '../../features/processing/store/processing';
import { useUserStatusStore } from '../../features/user-status/store/userStatus';
import { useConnectionQualityStore } from '../../ui/header/modules/connectionQuality/store/connectionQuality';
import { useTaskDockStore } from '../../ui/task-dock/store/task-dock';
import { useWebSocketClient } from '../api/socket/composables/useWebSocketClient';

export const useWorkspaceStore = defineStore('workspace', () => {
	const { connect: connectWebSocket } = useWebSocketClient();

	/**
	 * Non-fatal on purpose. A user without an agent (a supervisor or admin
	 * opening this app) would otherwise throw here, and `main.ts` aborts the
	 * whole bootstrap — including router creation — on the first rejection.
	 */
	async function initializeAgentSession() {
		try {
			await useAgentStore().initializeAgent();
		} catch (err) {
			// TECH-DEBT(TD-9): without an agent the feed is never ready
			console.warn('[workspace] agent session unavailable', err);
		}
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
		// The task feed is agent-scoped: until the agent session exists the SDK
		// drops every channel event and `allTask()` returns an empty list, so chats
		// (and later job/task channels) see nothing at all. Must precede them.
		await initializeAgentSession();
		// Processing stores, per attempt of any channel, end with their task.
		watchProcessingDisposal();
		// Chats coordinator (task feed + chats socket) needs the app socket up first.
		useChatsStore().initialize();
		useCallsStore().initialize();
		useOutboundCallAttemptsStore().initialize();
		useTaskDockStore().initialize();
		useGlobalHandlersStore().initialize();
		await useUserStatusStore().initialize();
	}

	return {
		initialize,
	};
});
