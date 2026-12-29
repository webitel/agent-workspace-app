import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WebSocketClientEvent } from '../../api/socket/enums/WebSocketClientEvent.enum';
import { useWorkspaceStore } from '../workspace';

const connect = vi.fn(async () => {});
const onWebSocketEvent = vi.fn();
const initializeAgent = vi.fn(async () => {});
const watchProcessingDisposal = vi.fn(() => {});
const initializeChats = vi.fn(() => {});
const initializeCalls = vi.fn(() => {});
const initializeGlobalHandlers = vi.fn(() => {});
const initializeUserStatus = vi.fn(async () => {});

vi.mock('../../api/socket/composables/useWebSocketClient', () => ({
	useWebSocketClient: () => ({
		connect: () => connect(),
		on: (...args: unknown[]) => onWebSocketEvent(...args),
	}),
}));
vi.mock('../../../features/agent/store/agent', () => ({
	useAgentStore: () => ({
		initializeAgent: () => initializeAgent(),
	}),
}));
vi.mock('../../../features/processing/store/processing', () => ({
	watchProcessingDisposal: () => watchProcessingDisposal(),
}));
vi.mock('../../../features/chats/store/chats', () => ({
	useChatsStore: () => ({
		initialize: () => initializeChats(),
	}),
}));
vi.mock('../../../features/calls/store/calls', () => ({
	useCallsStore: () => ({
		initialize: () => initializeCalls(),
	}),
}));
vi.mock('../../../features/global-handlers/store/globalHandlers', () => ({
	useGlobalHandlersStore: () => ({
		initialize: () => initializeGlobalHandlers(),
	}),
}));
vi.mock('../../../features/user-status/store/userStatus', () => ({
	useUserStatusStore: () => ({
		initialize: () => initializeUserStatus(),
	}),
}));
vi.mock(
	'../../../ui/header/modules/connectionQuality/store/connectionQuality',
	() => ({
		useConnectionQualityStore: () => ({
			initialize: vi.fn(),
		}),
	}),
);

describe('useWorkspaceStore', () => {
	beforeEach(() => {
		setActivePinia(createPinia());
		vi.clearAllMocks();
		connect.mockResolvedValue(undefined);
		initializeAgent.mockResolvedValue(undefined);
	});

	/**
	 * The SDK drops every channel event and returns an empty task list until the
	 * agent session exists, so the task-feed consumers must not start before it.
	 */
	it('connects, then resolves the agent session, then starts the chats coordinator', async () => {
		const order: string[] = [];

		connect.mockImplementation(async () => {
			order.push('connect');
		});
		initializeAgent.mockImplementation(async () => {
			order.push('agent');
		});
		initializeChats.mockImplementation(() => {
			order.push('chats');
		});

		await useWorkspaceStore().initialize();

		expect(order).toEqual([
			'connect',
			'agent',
			'chats',
		]);
	});

	/**
	 * A user without an agent — a supervisor or admin opening this app — must
	 * still get a working workspace. `main.ts` aborts the whole bootstrap,
	 * router included, on the first rejection.
	 */
	it('still starts the rest of the workspace when the agent session fails', async () => {
		initializeAgent.mockRejectedValue(new Error('no agent for this user'));

		await expect(useWorkspaceStore().initialize()).resolves.toBeUndefined();

		expect(initializeChats).toHaveBeenCalledTimes(1);
		expect(initializeCalls).toHaveBeenCalledTimes(1);
		expect(initializeGlobalHandlers).toHaveBeenCalledTimes(1);
		expect(initializeUserStatus).toHaveBeenCalledTimes(1);
	});

	// Calls and chats both render processing forms; neither owns their cleanup.
	it('starts processing store disposal once, for every channel', async () => {
		await useWorkspaceStore().initialize();

		expect(watchProcessingDisposal).toHaveBeenCalledTimes(1);
	});

	/**
	 * Subscriptions end with their connection, while a watcher started twice
	 * would handle every event twice.
	 */
	it('sets the session up again after a reconnect, without starting the coordinators twice', async () => {
		await useWorkspaceStore().initialize();
		const [event, onReconnect] = onWebSocketEvent.mock.calls[0];
		expect(event).toBe(WebSocketClientEvent.AfterAuth);

		onReconnect();
		await vi.waitFor(() =>
			expect(initializeUserStatus).toHaveBeenCalledTimes(2),
		);

		expect(initializeAgent).toHaveBeenCalledTimes(2);
		expect(initializeCalls).toHaveBeenCalledTimes(2);
		expect(watchProcessingDisposal).toHaveBeenCalledTimes(1);
		expect(initializeChats).toHaveBeenCalledTimes(1);
		expect(initializeGlobalHandlers).toHaveBeenCalledTimes(1);
	});

	it('does not resolve the agent session before the socket is connected', async () => {
		connect.mockRejectedValue(new Error('socket down'));

		await expect(useWorkspaceStore().initialize()).rejects.toThrow(
			'socket down',
		);

		expect(initializeAgent).not.toHaveBeenCalled();
	});
});
