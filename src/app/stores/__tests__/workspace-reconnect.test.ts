import { createPinia, setActivePinia } from 'pinia';
import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from 'vitest';
import type { Call, Task } from 'webitel-sdk';

import { mockEmit } from '../../../../test/setup';
import { WebSocketClientEvent } from '../../api/socket/enums/WebSocketClientEvent.enum';
import { WebSocketConnectionState } from '../../api/socket/enums/WebSocketConnectionState.enum';

/*
 * The real webitel-sdk client, socket manager and stores against a server
 * played by `FakeSocket`. The bugs of WS-258 were in what the SDK keeps and
 * drops between two connections, so a mocked client would not have shown them.
 */

vi.mock('../../../features/chats/store/chats', () => ({
	useChatsStore: () => ({
		initialize: vi.fn(),
	}),
}));
vi.mock('../../../features/global-handlers/store/globalHandlers', () => ({
	useGlobalHandlersStore: () => ({
		initialize: vi.fn(),
	}),
}));
// brings every page of the app with it
vi.mock('../../router', () => ({
	router: {
		currentRoute: {
			value: {},
		},
	},
}));
const { getUserStatus } = vi.hoisted(() => ({
	getUserStatus: vi.fn(),
}));
vi.mock('../../../features/user-status/api/UsersStatusAPI', () => ({
	getUserStatus,
	setUserStatus: vi.fn(),
}));

type Frame = {
	seq: number;
	action: string;
	data?: {
		token?: string;
	};
};

const server = {
	isUp: true,
	/** accepts connections, answers nothing */
	isSilent: false,
	isTokenRefused: false,
	/** says hello, answers nothing after it */
	isStuckAfterHello: false,
	/** requests answered with an error */
	failingActions: [] as string[],
	authDelay: 1,
	/** the phone of its own: JsSIP when false */
	b2bua: true,
	pingInterval: undefined as number | undefined,
	tokens: [] as (string | undefined)[],
	status: 'offline',
	tasks: [] as object[],
	calls: [] as object[],
	sockets: [] as FakeSocket[],
};

// what test.webitel.me answers to a token it does not know
const UNAUTHENTICATED = {
	id: 'app.session.unauthenticated',
	status: 'Unauthorized',
	detail: 'unauthenticated',
	code: 401,
};

const UNAVAILABLE = {
	id: 'app.unavailable',
	status: 'Internal Server Error',
	detail: 'unavailable',
	code: 500,
};

const SIP_URL = 'wss://sip.test';

class FakeSocket {
	onopen?: () => void;
	onclose?: (event: { code: number }) => void;
	onmessage?: (event: { data: string }) => void;
	/** Subscriptions live on the server per connection. */
	requests: string[] = [];

	constructor(url: string) {
		// the web phone's own connection, never answered
		if (url === SIP_URL) return;

		server.sockets.push(this);
		setTimeout(() => {
			if (!server.isUp) {
				this.drop();
				return;
			}
			this.onopen?.();
			if (server.isSilent) return;
			this.push({
				event: 'hello',
				data: {
					sock_id: 'sock',
					b2bua: server.b2bua,
					ping_interval: server.pingInterval,
					session: {
						user_id: 1,
					},
				},
			});
		}, 1);
	}

	push(message: object) {
		this.onmessage?.({
			data: JSON.stringify(message),
		});
	}

	send(raw: string) {
		if (!server.isUp || server.isSilent || server.isStuckAfterHello) return;
		const { seq, action, data } = JSON.parse(raw) as Frame;
		this.requests.push(action);
		const isAuth = action === 'authentication_challenge';
		if (isAuth) server.tokens.push(data?.token);
		const error =
			(isAuth && server.isTokenRefused && UNAUTHENTICATED) ||
			(server.failingActions.includes(action) && UNAVAILABLE);
		setTimeout(
			() =>
				this.push({
					seq_reply: seq,
					...(error
						? {
								status: 'FAIL',
								error,
							}
						: {
								status: 'OK',
								data: this.replyTo(action),
							}),
				}),
			isAuth ? server.authDelay : 1,
		);
	}

	replyTo(action: string): object {
		switch (action) {
			case 'cc_agent_session':
				return {
					agent_id: 1,
					status: server.status,
					status_duration: 0,
					channels: [],
				};
			case 'user_default_device':
				return {
					server: SIP_URL,
					uri: 'sip:100@sip.test',
				};
			case 'cc_agent_tasks':
				return {
					items: server.tasks,
				};
			case 'subscribe_call':
				return {
					items: server.calls,
				};
			default:
				return {};
		}
	}

	close() {}

	drop() {
		this.onclose?.({
			code: 1006,
		});
	}

	/** An event reaches only a connection that asked for it. */
	notify(subscription: string, message: object) {
		if (this.requests.includes(subscription)) this.push(message);
	}
}

const connection = () => server.sockets.at(-1) as FakeSocket;

function setStatus(status: string) {
	server.status = status;
	connection().notify('cc_agent_subscribe_status', {
		event: 'agent_status',
		data: {
			agent_id: 1,
			status,
			channels: [],
		},
	});
}

function setUserStatus(status: string) {
	connection().notify('subscribe_users_status', {
		event: 'user_state',
		data: {
			state: {
				status,
			},
		},
	});
}

const buildForm = (id = 'form-1') => ({
	id,
	title: 'Result',
	body: [
		{
			id: 'comment',
			view: {
				component: 'wt-input',
			},
		},
	],
	actions: [
		{
			id: 'save',
			view: {},
		},
	],
});

const buildTask = (attemptId: number, over = {}) => ({
	attempt_id: attemptId,
	channel: 'im',
	status: 'bridged',
	state: 'bridged',
	queue_id: 1,
	queue_name: 'Support',
	has_form: true,
	has_reporting: true,
	form: buildForm(),
	...over,
});

const buildCall = (id: string) => ({
	id,
	app_id: 'app',
	state: 'active',
	direction: 'inbound',
	created_at: 1_700_000_000_000,
	answered_at: 1_700_000_001_000,
	from: {
		number: '100',
	},
	to: {
		number: '200',
	},
});

async function boot() {
	const { useWebSocketClient } = await import(
		'../../api/socket/composables/useWebSocketClient'
	);
	const { useWorkspaceStore } = await import('../workspace');
	const { useAgentStore } = await import('../../../features/agent/store/agent');
	const { useCallsStore } = await import('../../../features/calls/store/calls');
	const { useUserStatusStore } = await import(
		'../../../features/user-status/store/userStatus'
	);
	const { useProcessingStore } = await import(
		'../../../features/processing/store/processing'
	);
	const { useOutboundCallAttemptsStore } = await import(
		'../../../features/calls/store/outboundCallAttempts'
	);

	const initialized = useWorkspaceStore().initialize();
	await vi.advanceTimersByTimeAsync(5_100); // the wait for the phone
	await initialized;

	const client = useWebSocketClient();
	return {
		client,
		agent: useAgentStore(),
		calls: useCallsStore(),
		userStatus: useUserStatusStore(),
		outboundCallAttempts: useOutboundCallAttemptsStore(),
		useProcessingStore,
		taskIds: () => (client.tasks.value ?? []).map((task) => task.id),
		getTask: (id: number) =>
			client.tasks.value?.find((task) => task.id === id) as Task,
	};
}

const FIRST_RETRY_MS = 1_100;

describe('workspace after the socket drops', () => {
	const originalLocation = window.location;

	/** Compiles the module graph outside the first test's timeout. */
	beforeAll(async () => {
		await import('../workspace');
	}, 60_000);

	beforeEach(() => {
		vi.useFakeTimers();
		vi.resetModules();
		vi.stubGlobal('WebSocket', FakeSocket);
		vi.stubEnv('VITE_WEB_SOCKET_URL', 'wss://server.test/ws');
		vi.stubEnv('VITE_AUTH_URL', 'https://server.test/auth');
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		Object.assign(server, {
			isUp: true,
			isSilent: false,
			isTokenRefused: false,
			isStuckAfterHello: false,
			failingActions: [],
			authDelay: 1,
			b2bua: true,
			pingInterval: undefined,
			tokens: [],
			status: 'offline',
			tasks: [],
			calls: [],
			sockets: [],
		});
		getUserStatus.mockReset().mockResolvedValue('');
		mockEmit.mockClear();
		localStorage.clear();
		setActivePinia(createPinia());
	});

	afterEach(() => {
		Object.defineProperty(window, 'location', {
			value: originalLocation,
			writable: true,
		});
		vi.useRealTimers();
		vi.unstubAllGlobals();
		vi.unstubAllEnvs();
		vi.restoreAllMocks();
	});

	async function dropAndReconnect(whileDown = () => {}) {
		connection().drop();
		whileDown();
		await vi.advanceTimersByTimeAsync(FIRST_RETRY_MS);
	}

	describe('coming back', () => {
		it('reconnects after an hour without a network', async () => {
			const { client } = await boot();
			server.isUp = false;
			connection().drop();
			await vi.advanceTimersByTimeAsync(3_600_000);
			expect(client.state.value).toBe(WebSocketConnectionState.Reconnecting);

			server.isUp = true;
			await vi.advanceTimersByTimeAsync(16_000);

			expect(client.state.value).toBe(WebSocketConnectionState.Connected);
		});

		it('gives up an attempt the server leaves unanswered and makes the next one', async () => {
			const { client } = await boot();
			server.isSilent = true;
			await dropAndReconnect();
			const attempts = server.sockets.length;
			expect(client.state.value).toBe(WebSocketConnectionState.Reconnecting);

			server.isSilent = false;
			await vi.advanceTimersByTimeAsync(13_000);

			expect(server.sockets).toHaveLength(attempts + 1);
			expect(client.state.value).toBe(WebSocketConnectionState.Connected);
		});

		it('goes to the login page and stops retrying when the token is refused', async () => {
			await boot();
			Object.defineProperty(window, 'location', {
				value: {
					href: 'https://server.test/agent-workspace/chats',
				},
				writable: true,
			});
			server.isTokenRefused = true;
			await dropAndReconnect();
			const attempts = server.sockets.length;

			expect(window.location.href).toBe(
				'https://server.test/auth?redirectTo=https%3A%2F%2Fserver.test%2Fagent-workspace%2Fchats',
			);
			await vi.advanceTimersByTimeAsync(60_000);
			expect(server.sockets).toHaveLength(attempts);
		});

		it('sends the token stored by a login in another tab', async () => {
			localStorage.setItem('access-token', 'expired');
			await boot();
			expect(server.tokens).toEqual([
				'expired',
			]);

			await dropAndReconnect(() => {
				localStorage.setItem('access-token', 'renewed');
			});

			expect(server.tokens).toEqual([
				'expired',
				'renewed',
			]);
		});

		it('does not report every refused attempt while the server cannot authorize', async () => {
			const { client } = await boot();
			const onError = vi.fn();
			client.on(WebSocketClientEvent.Error, onError);
			server.failingActions = [
				'authentication_challenge',
			];
			const authorizations = server.tokens.length;
			await dropAndReconnect();
			await vi.advanceTimersByTimeAsync(60_000);

			expect(server.tokens.length).toBeGreaterThan(authorizations + 1);
			expect(onError).not.toHaveBeenCalled();
		});

		it('still reports an error of the phone that came during a successful attempt', async () => {
			const { client } = await boot();
			const onError = vi.fn();
			client.on(WebSocketClientEvent.Error, onError);
			server.failingActions = [
				'user_default_device',
			];
			// the phone fails before the attempt is through
			server.authDelay = 50;

			await dropAndReconnect();

			expect(client.state.value).toBe(WebSocketConnectionState.Connected);
			expect(onError).toHaveBeenCalledExactlyOnceWith(UNAVAILABLE);
		});

		it('keeps the new connection when an abandoned attempt had a ping unanswered', async () => {
			server.pingInterval = 30_000;
			const { client } = await boot();
			server.isStuckAfterHello = true;
			await dropAndReconnect();
			server.isStuckAfterHello = false;
			await vi.advanceTimersByTimeAsync(13_000);
			expect(client.state.value).toBe(WebSocketConnectionState.Connected);
			const sockets = server.sockets.length;

			await vi.advanceTimersByTimeAsync(10_000);

			expect(server.sockets).toHaveLength(sockets);
			expect(client.state.value).toBe(WebSocketConnectionState.Connected);
		});

		it('starts a new attempt when the socket drops again while the phone is coming up', async () => {
			const { client } = await boot();
			// no phone event ever comes, so the wait for the phone lasts 5s
			vi.spyOn(client.getClient(), 'registerCallClient').mockResolvedValue();
			client.getClient().phone = undefined;
			await dropAndReconnect();
			expect(client.state.value).toBe(WebSocketConnectionState.Connected);

			await dropAndReconnect();

			expect(client.state.value).toBe(WebSocketConnectionState.Connected);
		});

		it('disconnects the previous phone', async () => {
			const { client } = await boot();
			const previousPhone = client.getClient().phone;
			expect(previousPhone?.isRegistered()).toBe(true);

			await dropAndReconnect();

			expect(previousPhone?.isRegistered()).toBe(false);
			expect(client.getClient().phone).not.toBe(previousPhone);
			expect(client.getClient().phoneIsRegister()).toBe(true);
		});
	});

	describe('agent status and DnD', () => {
		it('shows the status set while the socket was down', async () => {
			const { agent } = await boot();
			expect(agent.status).toBe('offline');

			await dropAndReconnect(() => {
				server.status = 'pause';
			});

			expect(agent.status).toBe('pause');
		});

		it('keeps following status changes', async () => {
			const { agent } = await boot();
			await dropAndReconnect();

			setStatus('online');

			expect(agent.status).toBe('online');
		});

		it('follows the status once a request the server failed goes through', async () => {
			const { agent, client } = await boot();
			server.failingActions = [
				'cc_agent_session',
			];
			await dropAndReconnect(() => {
				server.status = 'pause';
			});
			expect(client.state.value).toBe(WebSocketConnectionState.Connected);
			expect(agent.status).toBe('offline');

			server.failingActions = [];
			await vi.advanceTimersByTimeAsync(15_000);
			expect(agent.status).toBe('pause');

			setStatus('online');
			expect(agent.status).toBe('online');
		});

		it('gives a call and the agent the same task when the agent is read later than the calls', async () => {
			const { calls, getTask } = await boot();
			server.failingActions = [
				'cc_agent_session',
			];
			await dropAndReconnect(() => {
				server.tasks = [
					buildTask(1, {
						channel: 'call',
					}),
				];
				server.calls = [
					{
						...buildCall('call-1'),
						queue: {
							attempt_id: '1',
						},
						task: buildTask(1, {
							channel: 'call',
						}),
					},
				];
			});
			expect(calls.callList[0].task?.id).toBe(1);
			expect(getTask(1)).toBeUndefined();

			server.failingActions = [];
			await vi.advanceTimersByTimeAsync(15_000);

			expect(getTask(1)).toBe(calls.callList[0].task);
		});

		it('does not keep asking for an agent the user never had', async () => {
			server.failingActions = [
				'cc_agent_session',
			];
			await boot();
			await dropAndReconnect();
			await vi.advanceTimersByTimeAsync(60_000);

			expect(
				connection().requests.filter((action) => action === 'cc_agent_session'),
			).toHaveLength(1);
		});

		it('reads DnD again and keeps following it', async () => {
			const { userStatus } = await boot();
			expect(userStatus.isDnd).toBe(false);
			getUserStatus.mockResolvedValue('dnd');
			await dropAndReconnect();
			expect(userStatus.isDnd).toBe(true);

			setUserStatus('');

			expect(userStatus.isDnd).toBe(false);
		});
	});

	describe('tasks', () => {
		it('keeps what the agent typed into a processing form', async () => {
			server.tasks = [
				buildTask(1),
			];
			const { getTask, useProcessingStore } = await boot();
			const processing = useProcessingStore(getTask(1));
			processing.initialize();
			processing.change(processing.formBody[0], 'call back on Monday');

			await dropAndReconnect();

			const processingAfter = useProcessingStore(getTask(1));
			expect(processingAfter.formBody[0].value).toBe('call back on Monday');
		});

		it('shows the form the server moved on to', async () => {
			server.tasks = [
				buildTask(1),
			];
			const { getTask, useProcessingStore } = await boot();
			const processing = useProcessingStore(getTask(1));
			expect(processing.formTitle).toBe('Result');

			await dropAndReconnect(() => {
				server.tasks = [
					buildTask(1, {
						form: {
							...buildForm('form-2'),
							title: 'Next step',
						},
					}),
				];
			});

			expect(processing.formTitle).toBe('Next step');
		});

		it('unlocks the form when the connection is lost while it is being sent', async () => {
			server.tasks = [
				buildTask(1),
			];
			const { getTask, useProcessingStore } = await boot();
			const processing = useProcessingStore(getTask(1));
			processing.initialize();
			server.isSilent = true;
			void processing.submit(processing.formActions[0]);
			expect(processing.isSubmitting).toBe(true);
			server.isSilent = false;

			await dropAndReconnect();

			expect(processing.isSubmitting).toBe(false);
		});

		it('drops the finished tasks and adds the new ones', async () => {
			server.tasks = [
				buildTask(1),
				buildTask(2),
			];
			const { taskIds } = await boot();
			expect(taskIds()).toEqual([
				1,
				2,
			]);

			await dropAndReconnect(() => {
				server.tasks = [
					buildTask(2),
					buildTask(3),
				];
			});

			expect(taskIds()).toEqual([
				2,
				3,
			]);
		});

		it('takes over the state a task reached while the socket was down', async () => {
			server.tasks = [
				buildTask(1),
			];
			const { getTask } = await boot();
			const task = getTask(1);

			await dropAndReconnect(() => {
				server.tasks = [
					buildTask(1, {
						state: 'processing',
						leaving_at: 1_700_000_000_000,
						processing_sec: 60,
						processing_timeout_at: 1_700_000_060_000,
					}),
				];
			});

			expect(getTask(1)).toBe(task);
			expect(task.state).toBe('processing');
			expect(task.processingTimeoutAt).toBe(1_700_000_060_000);
			// the timer's colour is counted from it
			expect(task.totalProcessingSec).toBe(60);
			expect(task.startProcessingAt).toBe(1_700_000_000_000);
		});
	});

	describe('calls', () => {
		it('shows a call that comes after the reconnect', async () => {
			const { calls } = await boot();
			await dropAndReconnect();
			expect(calls.callList).toHaveLength(0);

			connection().notify('subscribe_call', {
				event: 'call',
				data: {
					call: {
						id: 'call-1',
						event: 'ringing',
						data: {
							...buildCall('call-1'),
							direction: 'outbound',
						},
					},
				},
			});

			expect(calls.callList.map((call: Call) => call.id)).toEqual([
				'call-1',
			]);
		});

		it('reads the calls once a request the server failed goes through', async () => {
			const { calls } = await boot();
			server.failingActions = [
				'subscribe_call',
			];
			await dropAndReconnect(() => {
				server.calls = [
					buildCall('call-1'),
				];
			});
			expect(calls.callList).toHaveLength(0);

			server.failingActions = [];
			await vi.advanceTimersByTimeAsync(15_000);

			expect(calls.callList).toHaveLength(1);
		});

		it('shows whom a call was connected to while the socket was down', async () => {
			server.calls = [
				buildCall('call-1'),
			];
			const { calls } = await boot();
			const [call] = calls.callList;
			expect(call.displayNumber).toBe('100');

			await dropAndReconnect(() => {
				server.calls = [
					{
						...buildCall('call-1'),
						from: {
							number: '300',
						},
						variables: {
							order: '42',
						},
					},
				];
			});

			expect(call.displayNumber).toBe('300');
			expect(call.variables).toEqual({
				order: '42',
			});
		});

		it('refuses a dial while the socket is down instead of leaving it hanging', async () => {
			server.b2bua = false;
			const microphoneTracks: {
				stop: () => void;
			}[] = [];
			vi.stubGlobal('navigator', {
				...navigator,
				mediaDevices: {
					getUserMedia: async () => {
						const track = {
							stop: vi.fn(),
						};
						microphoneTracks.push(track);
						return {
							getTracks: () => [
								track,
							],
						};
					},
				},
			});
			const { outboundCallAttempts } = await boot();
			server.isUp = false;
			await dropAndReconnect();

			await outboundCallAttempts.start('200');

			expect(outboundCallAttempts.attempts).toEqual([]);
			expect(mockEmit).toHaveBeenCalledExactlyOnceWith('notification', {
				type: 'error',
				text: 'The call could not be placed. Please try again.',
			});
			for (const { stop } of microphoneTracks) expect(stop).toHaveBeenCalled();
		});

		it('drops a call that ended while the socket was down and marks it ended', async () => {
			server.calls = [
				buildCall('call-1'),
			];
			const { calls } = await boot();
			const [call] = calls.callList;
			expect(call.hangupAt).toBe(0);

			await dropAndReconnect(() => {
				server.calls = [];
			});

			expect(calls.callList).toHaveLength(0);
			expect(call.hangupAt).toBeGreaterThan(0);
		});

		it('keeps the object of a call that goes on and refreshes its state', async () => {
			server.calls = [
				buildCall('call-1'),
			];
			const { calls } = await boot();
			const [call] = calls.callList;

			await dropAndReconnect(() => {
				server.calls = [
					{
						...buildCall('call-1'),
						state: 'hold',
					},
				];
			});

			expect(calls.callList[0]).toBe(call);
			expect(call.isHold).toBe(true);
		});
	});
});
