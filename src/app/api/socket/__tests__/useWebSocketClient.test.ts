import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from 'vitest';
import { effectScope } from 'vue';
import { mockEmit as emitMock } from '../../../../../test/setup';
import { WebSocketConnectionState } from '../enums/WebSocketConnectionState.enum';

// eventBus is mocked globally in src/test/setup.ts (eventBus.$emit -> mockEmit)

// Fake Client: records instances, lets tests fire SDK events synchronously.
// `phone.ua` is present so markAsyncPhoneRaw resolves immediately (no 5s wait).
class FakeClient {
	static instances: FakeClient[] = [];
	config: unknown;
	handlers: Record<string, ((...a: unknown[]) => void)[]> = {};
	phone = {
		ua: {},
	};
	callStore = new Map();
	connect = vi.fn().mockResolvedValue(undefined);
	auth = vi.fn().mockResolvedValue(undefined);
	disconnect = vi.fn().mockResolvedValue(undefined);
	destroy = vi.fn().mockResolvedValue(undefined);
	agent: {
		task: Map<string, unknown>;
	} = {
		task: new Map(),
	};
	agentSession = vi.fn().mockResolvedValue(undefined);
	latency = vi.fn().mockResolvedValue(42);

	constructor(config: unknown) {
		this.config = config;
		FakeClient.instances.push(this);
	}

	allCall() {
		return Array.from(this.callStore.values());
	}

	allTask() {
		if (!this.agent) return [];
		return Array.from(this.agent.task.values());
	}

	on(event: string, cb: (...a: unknown[]) => void) {
		this.handlers[event] ??= [];
		this.handlers[event].push(cb);
	}

	fire(event: string, ...args: unknown[]) {
		for (const cb of this.handlers[event] ?? []) {
			cb(...args);
		}
	}
}

vi.mock('webitel-sdk', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	Client: FakeClient,
}));

// The mocked Client is a FakeClient at runtime; the manager's types still see
// the real Client, so cast when touching test-only members (fire, *Store).
type Cli = InstanceType<typeof FakeClient>;
const asFake = (c: unknown) => c as unknown as Cli;

// Connect the singleton and return its (faked) client.
async function connectCli(
	api: Awaited<ReturnType<typeof loadModule>>,
	{
		forceReconnect = false,
	}: {
		forceReconnect?: boolean;
	} = {},
): Promise<Cli> {
	await api.connect({
		force: forceReconnect,
	});
	return asFake(api.getClient());
}

// Fresh module (singleton state) per test.
async function loadModule() {
	vi.resetModules();
	FakeClient.instances = [];
	const mod = await import('../composables/useWebSocketClient');
	return mod.useWebSocketClient();
}

describe('useWebSocketClient', () => {
	/**
	 * The first import compiles the manager and the ui-sdk barrel it pulls in,
	 * which under coverage or a loaded runner outlasts the 5s test timeout. Pay
	 * that once here: a test that timed out on it left its connect() running,
	 * and the FakeClient it built landed in the next test's `instances`.
	 * resetModules() keeps vite's transform cache, so re-imports stay cheap.
	 */
	beforeAll(async () => {
		await import('../composables/useWebSocketClient');
	}, 60_000);

	beforeEach(() => {
		localStorage.clear();
	});

	describe('connect', () => {
		it('connects + authenticates and reports Connected', async () => {
			const api = await loadModule();

			const cli = await connectCli(api);

			expect(FakeClient.instances).toHaveLength(1);
			// cli is a shallowReactive proxy over the raw instance — assert through it
			expect(cli.connect).toHaveBeenCalledOnce();
			expect(cli.auth).toHaveBeenCalledOnce();
			expect(api.state.value).toBe(WebSocketConnectionState.Connected);
		});

		it('reuses the cached client while Connected', async () => {
			const api = await loadModule();

			const a = await connectCli(api);
			const b = await connectCli(api);

			expect(a).toBe(b);
			expect(FakeClient.instances).toHaveLength(1);
		});

		it('dedupes concurrent calls into one client', async () => {
			const api = await loadModule();

			const [a, b] = await Promise.all([
				connectCli(api),
				connectCli(api),
			]);

			expect(a).toBe(b);
			expect(FakeClient.instances).toHaveLength(1);
		});

		it('forceReconnect reuses the same instance, re-establishing its session', async () => {
			const api = await loadModule();

			const a = await connectCli(api);
			const b = await connectCli(api, {
				forceReconnect: true,
			});

			// one stable instance across reconnects (preserves reactive proxies)
			expect(a).toBe(b);
			expect(FakeClient.instances).toHaveLength(1);
			expect(a.disconnect).toHaveBeenCalledOnce();
			expect(a.connect).toHaveBeenCalledTimes(2);
			expect(a.auth).toHaveBeenCalledTimes(2);
		});

		it('reads endpoint/token config from localStorage', async () => {
			localStorage.setItem('access-token', 'tok-123');
			localStorage.setItem(
				'CONFIG',
				JSON.stringify({
					CLI: {
						debug: true,
					},
				}),
			);
			const api = await loadModule();

			await connectCli(api);

			expect(FakeClient.instances[0].config).toMatchObject({
				token: 'tok-123',
				debug: true,
				registerWebDevice: true, // defaulted on
			});
		});
	});

	describe('domain operations', () => {
		it('resolves the SDK client latency without connecting', async () => {
			const api = await loadModule();

			const value = await api.latency();

			const cli = asFake(api.getClient());
			expect(cli.connect).not.toHaveBeenCalled();
			expect(cli.latency).toHaveBeenCalledOnce();
			expect(value).toBe(42);
		});
	});

	describe('destroyClient', () => {
		it('destroys the client and reports Disconnected', async () => {
			const api = await loadModule();
			const cli = await connectCli(api);

			await api.destroyClient();

			expect(cli.destroy).toHaveBeenCalledOnce();
			expect(api.state.value).toBe(WebSocketConnectionState.Disconnected);
		});

		it('drops a pending reconnect before the client finishes closing', async () => {
			const api = await loadModule();
			const cli = await connectCli(api);
			vi.useFakeTimers();
			cli.destroy.mockImplementation(
				() => new Promise<void>((resolve) => setTimeout(resolve, 5000)),
			);

			cli.fire('disconnected', 1006);
			const destroyed = api.destroyClient();
			await vi.advanceTimersByTimeAsync(20_000);
			await destroyed;

			expect(cli.connect).toHaveBeenCalledOnce();
			expect(FakeClient.instances).toHaveLength(1);
			expect(api.state.value).toBe(WebSocketConnectionState.Disconnected);
			vi.useRealTimers();
		});

		it('does nothing when there is no client', async () => {
			const api = await loadModule();

			await api.destroyClient();

			expect(FakeClient.instances).toHaveLength(0);
		});
	});

	describe('event pipeline', () => {
		it('forwards SDK events to registered listeners', async () => {
			const api = await loadModule();
			const onMetric = vi.fn();
			api.on(api.Event.CallMediaMetric, onMetric);

			const cli = await connectCli(api);
			cli.fire('call_media_metric', {
				mos: {
					average: 4,
				},
			});

			expect(onMetric).toHaveBeenCalledWith({
				mos: {
					average: 4,
				},
			});
		});

		it('forwards the SDK system_settings_changed event to registered listeners', async () => {
			const api = await loadModule();
			const onSystemSettingsChanged = vi.fn();
			api.on(api.Event.SystemSettingsChanged, onSystemSettingsChanged);

			const cli = await connectCli(api);
			cli.fire('system_settings_changed', {
				name: 'show_full_contact',
				value: true,
			});

			expect(onSystemSettingsChanged).toHaveBeenCalledWith({
				name: 'show_full_contact',
				value: true,
			});
		});

		it('emits a notification on the SDK show_message event', async () => {
			const api = await loadModule();
			const cli = await connectCli(api);

			cli.fire('show_message', {
				type: 'info',
				message: 'hi',
				timeout: 3000,
			});

			expect(emitMock).toHaveBeenCalledWith('notification', {
				type: 'info',
				text: 'hi',
				timeout: 3000,
			});
		});
	});

	describe('reconnect on disconnect', () => {
		beforeEach(() => vi.useFakeTimers());
		afterEach(() => vi.useRealTimers());

		it('enters Reconnecting and re-establishes the same instance after backoff', async () => {
			const api = await loadModule();
			const cli = await connectCli(api);

			cli.fire('disconnected', 1006, 'gone');
			expect(api.state.value).toBe(WebSocketConnectionState.Reconnecting);

			// first backoff is 1000 * 2^0 = 1000ms
			await vi.advanceTimersByTimeAsync(1000);

			// reused, not rebuilt — reactive proxies survive the reconnect
			expect(FakeClient.instances).toHaveLength(1);
			expect(cli.disconnect).toHaveBeenCalledOnce();
			expect(cli.connect).toHaveBeenCalledTimes(2);
			expect(api.state.value).toBe(WebSocketConnectionState.Connected);
		});
	});

	describe('reactive slices', () => {
		it('getClient creates the instance synchronously without connecting', async () => {
			const api = await loadModule();

			const cli = api.getClient();

			expect(cli).toBeDefined();
			expect(FakeClient.instances).toHaveLength(1);
			expect(cli.connect).not.toHaveBeenCalled();
			expect(api.state.value).toBe(WebSocketConnectionState.Idle);
		});

		it('slices are undefined until the instance exists', async () => {
			const api = await loadModule();

			expect(api.calls.value).toBeUndefined();
			expect(api.tasks.value).toBeUndefined();
		});

		it('calls reflects the callStore contents reactively', async () => {
			const api = await loadModule();

			const cli = await connectCli(api);
			expect(api.calls.value).toEqual([]);

			const call = {
				id: 'c1',
			};
			cli.callStore.set('c1', call);

			expect(api.calls.value).toEqual([
				call,
			]);
		});

		it('tasks reflects the agent task store reactively', async () => {
			const api = await loadModule();

			await connectCli(api);
			// getAgentSession wraps agent reactive — the source tasks tracks
			await api.getAgentSession();
			const cli = asFake(api.getClient());
			expect(api.tasks.value).toEqual([]);

			const task = {
				id: 't1',
			};
			cli.agent.task.set('t1', task);

			expect(api.tasks.value).toEqual([
				task,
			]);
		});

		it('resets slices to undefined after destroy (instance swap)', async () => {
			const api = await loadModule();

			await api.connect();
			expect(api.calls.value).toBeDefined();
			expect(api.tasks.value).toBeDefined();

			await api.destroyClient();

			// slices going undefined proves the instance was torn down
			expect(api.calls.value).toBeUndefined();
			expect(api.tasks.value).toBeUndefined();
		});

		it('reports the task feed ready once the agent session loads', async () => {
			const api = await loadModule();
			expect(api.isTaskFeedReady.value).toBe(false);

			await connectCli(api);
			await api.getAgentSession();
			expect(api.isTaskFeedReady.value).toBe(true);

			await api.destroyClient();
			expect(api.isTaskFeedReady.value).toBe(false);
		});

		it('getAgentSession resolves the agent and wraps it once', async () => {
			const api = await loadModule();

			const agentA = await api.getAgentSession();
			const agentB = await api.getAgentSession();

			expect(api.getClient().agentSession).toHaveBeenCalledTimes(2);
			expect(agentA).toBe(agentB); // idempotent reactive wrap
			expect(api.agent.value).toBe(agentA); // computed mirrors it
		});
	});

	describe('event subscription', () => {
		it('on() returns an unsubscribe that stops further delivery', async () => {
			const api = await loadModule();
			const onMetric = vi.fn();

			const off = api.on(api.Event.CallMediaMetric, onMetric);
			const cli = await connectCli(api);

			cli.fire('call_media_metric', {
				mos: {
					average: 4,
				},
			});
			off();
			cli.fire('call_media_metric', {
				mos: {
					average: 3,
				},
			});

			expect(onMetric).toHaveBeenCalledOnce();
		});

		it('auto-removes listeners when the caller effect scope is disposed', async () => {
			vi.resetModules();
			FakeClient.instances = [];
			const mod = await import('../composables/useWebSocketClient');
			const onMetric = vi.fn();

			const scope = effectScope();
			let cli: InstanceType<typeof FakeClient> | undefined;
			await scope.run(async () => {
				const api = mod.useWebSocketClient();
				api.on(api.Event.CallMediaMetric, onMetric);
				cli = await connectCli(api);
			});

			cli?.fire('call_media_metric', {
				mos: {
					average: 4,
				},
			});
			expect(onMetric).toHaveBeenCalledOnce();

			scope.stop(); // disposes scope -> listener auto-removed
			cli?.fire('call_media_metric', {
				mos: {
					average: 3,
				},
			});
			expect(onMetric).toHaveBeenCalledOnce(); // no further delivery
		});
	});
});
