import { eventBus } from '@webitel/ui-sdk/scripts';
import { markRaw, reactive, ref, shallowReactive, shallowRef } from 'vue';
import type { Call, ClientEvents, RtpMetrics, SipPhone } from 'webitel-sdk';
import { Client } from 'webitel-sdk';
import i18n from '../../locale/i18n';
import { redirectToLogin } from '../../scripts/redirectToLogin';
import { WebSocketClientEvent } from './enums/WebSocketClientEvent.enum';
import { WebSocketConnectionState } from './enums/WebSocketConnectionState.enum';
import {
	ConnectionLostError,
	isUnauthorizedError,
} from './utils/connectionErrors';
import { reconcileCalls } from './utils/reconcileCalls';
import { createReconnector } from './utils/reconnector';
import { refreshAgentSession } from './utils/refreshAgentSession';

/**
 * Socket client manager: owns the singleton webitel-sdk `Client`, its lifecycle
 * (connect/auth/reconnect/destroy), event fan-out and the reactive primitives
 * (`client`, `state`). `useWebSocketClient` layers the reactive slices and
 * public API on top.
 */

const MAX_RECONNECT_DELAY = 15000;
/** A reconnect attempt the server leaves unanswered gives way to the next one. */
const RECONNECT_ATTEMPT_TIMEOUT = 10000;

type EventCallback<T = unknown> = (payload: T) => void;

export type EventMap = {
	[WebSocketClientEvent.AfterAuth]: EventCallback<Client>;
	[WebSocketClientEvent.Error]: ClientEvents['error'];
	[WebSocketClientEvent.CallMediaMetric]: ClientEvents['call_media_metric'];
	[WebSocketClientEvent.Disconnected]: ClientEvents['disconnected'];
	[WebSocketClientEvent.ReconnectFailed]: () => void;
	[WebSocketClientEvent.PhoneRegistered]: EventCallback<boolean>;
	[WebSocketClientEvent.SystemSettingsChanged]: ClientEvents['system_settings_changed'];
};

// shallowRef so derived computeds re-resolve when the instance is swapped
// (destroy -> recreate); the instance stays shallowReactive so its top-level
// fields (e.g. agent) track.
export const client = shallowRef<Client | null>(null);
export const state = ref<WebSocketConnectionState>(
	WebSocketConnectionState.Idle,
);

let connectPromise: Promise<void> | null = null;

/** The agent on the client was read over a connection that is gone. */
let isAgentSessionStale = false;

/** What the SDK reported during the reconnect attempt in progress. */
let attemptErrors: Parameters<ClientEvents['error']>[0][] = [];

const listeners: { [T in WebSocketClientEvent]: EventMap[T][] } = {
	[WebSocketClientEvent.AfterAuth]: [],
	[WebSocketClientEvent.Error]: [],
	[WebSocketClientEvent.CallMediaMetric]: [],
	[WebSocketClientEvent.Disconnected]: [
		handleDisconnect,
	],
	[WebSocketClientEvent.ReconnectFailed]: [],
	[WebSocketClientEvent.PhoneRegistered]: [],
	[WebSocketClientEvent.SystemSettingsChanged]: [],
};

const { hostname, protocol } = window.location;
const origin = `${protocol}//${hostname}`.replace(/^http/, 'ws');

const endpoint =
	import.meta.env.MODE === 'production'
		? `${origin}/ws`
		: import.meta.env.VITE_WEB_SOCKET_URL;

function emit<K extends WebSocketClientEvent>(
	event: K,
	...payload: Parameters<EventMap[K]>
) {
	listeners[event].forEach((cb) => {
		// TS can't correlate union of callbacks with union of payloads, so cast
		(cb as (...args: Parameters<EventMap[K]>) => void)(...payload);
	});
}

/** Subscribe to a forwarded SDK event; returns an unsubscribe fn. */
export function on<K extends keyof EventMap>(
	event: K,
	cb: EventMap[K] | EventMap[K][],
): () => void {
	const added = Array.isArray(cb)
		? cb
		: [
				cb,
			];
	listeners[event].push(...added);

	return () => {
		for (const fn of added) {
			const i = listeners[event].indexOf(fn);
			if (i !== -1) listeners[event].splice(i, 1);
		}
	};
}

type CliConfig = {
	registerWebDevice?: boolean;
	debug?: boolean;
};

function getCliConfig(): CliConfig {
	try {
		const configStr = localStorage.getItem('CONFIG');
		if (!configStr) return {};
		const parsedConfig = JSON.parse(configStr) as {
			CLI?: CliConfig;
		};
		return parsedConfig.CLI ?? {};
	} catch {
		return {};
	}
}

function attachCoreHandlers(cli: Client) {
	cli.on('error', (e) => {
		// the SDK reports its own requests here; the lost connection has its popup
		if (e instanceof ConnectionLostError) return;
		// a failed attempt is followed by the next one, so its errors would repeat
		// for as long as the outage lasts; they are shown only if it succeeds
		if (state.value === WebSocketConnectionState.Reconnecting) {
			attemptErrors.push(e);
			return;
		}
		emit(WebSocketClientEvent.Error, e);
	});

	cli.on('disconnected', (code, err) => {
		emit(WebSocketClientEvent.Disconnected, code, err);
	});

	cli.on(WebSocketClientEvent.PhoneRegistered, (registered: boolean) => {
		emit(WebSocketClientEvent.PhoneRegistered, registered);
	});

	cli.on('show_message', (e: unknown) => {
		const event = (e ?? {}) as {
			type?: string;
			message?: string;
			timeout?: number;
		};
		eventBus.$emit('notification', {
			type: event.type,
			text: event.message,
			timeout: event.timeout,
		});
	});

	cli.on('call_media_metric', (e: RtpMetrics) => {
		emit(WebSocketClientEvent.CallMediaMetric, e);
	});

	cli.on('system_settings_changed', (e) => {
		emit(WebSocketClientEvent.SystemSettingsChanged, e);
	});

	cli.on('open_link', (e: unknown) => {
		const event = (e ?? {}) as {
			url?: string;
		};
		if (!event.url) return;
		const url = event.url.startsWith('https://')
			? event.url
			: `https://${event.url}`;
		window.open(url, '_blank');
	});
}

/**
 * cli.phone.ua is created after auth and has a setter-less `configuration` prop
 * that breaks Vue reactivity (WTEL-4236), so markRaw it once it appears (or on
 * `phone_connected`).
 */
async function markAsyncPhoneRaw(cli: Client) {
	return new Promise<void>((resolve) => {
		const timeout = window.setTimeout(resolve, 5000);

		const markUa = () => {
			// @ts-expect-error private
			if (!(cli.phone as SipPhone).ua) return;
			// @ts-expect-error private
			(cli.phone as SipPhone).ua = markRaw((cli.phone as SipPhone).ua);
			clearTimeout(timeout);
			resolve();
		};

		// @ts-expect-error private
		(cli.phone as SipPhone)?.ua ? markUa() : cli.on('phone_connected', markUa);
	});
}

// Creating the Client is sync (getClient); establishing the session is async
// (connect). One instance lives for the whole session — reconnects reuse it so
// the reactive store proxies keep identity; only destroyClient tears it down.

function createClient(): Client {
	const token = localStorage.getItem('access-token');
	const cliConfig = getCliConfig();

	// why reactive? https://github.com/vuejs/core/discussions/7811#discussioncomment-5181921
	const cli = shallowReactive(
		new Client({
			endpoint,
			token,
			registerWebDevice: cliConfig.registerWebDevice ?? true,
			debug: cliConfig.debug,
		}),
	);

	// @ts-expect-error private
	cli.callStore = reactive(cli.callStore);

	attachCoreHandlers(cli);

	return cli;
}

/** Singleton Client, created (sync) on first access. Does not connect. */
export function getClient(): Client {
	if (!client.value) {
		client.value = createClient();
	}
	return client.value;
}

/** Expose the live client on window for debugging. */
function setWindowCli(cli: Client | null) {
	(
		window as unknown as {
			cli?: Client | null;
		}
	).cli = cli;
}

type ClientInternals = {
	_config: {
		token?: string;
	};
	pingTimer: ReturnType<typeof setTimeout> | null;
	queueRequest?: Map<
		number,
		{
			reject(err: Error): void;
		}
	>;
};

/**
 * The SDK never settles the requests of a closed socket. Left hanging they hold
 * back whoever awaits them: a connect attempt, a processing form being sent.
 */
function rejectPendingRequests(cli: Client) {
	const { queueRequest } = cli as unknown as ClientInternals;
	if (!queueRequest?.size) return;

	const pending = [
		...queueRequest.values(),
	];
	queueRequest.clear();
	const error = new ConnectionLostError(
		i18n.global.t('ui.connectionLost.text'),
	);
	for (const { reject } of pending) reject(error);
}

async function closeConnection(cli: Client) {
	try {
		await cli.disconnect();
	} catch (e) {
		console.warn('[WS] disconnect error', e);
	}
	rejectPendingRequests(cli);
}

/**
 * The SDK creates a new phone on every connect and leaves the previous one
 * registered. It is removed from the client too: the SDK would take the
 * microphone and dial through it, and hide the failure. Without a phone the dial
 * goes to the closed socket and fails at once.
 */
async function disconnectPhone(cli: Client) {
	if (!cli.phone) return;
	try {
		await cli.phone.unregister();
		delete cli.phone;
	} catch (e) {
		console.warn('[WS] phone unregister error', e);
	}
	// the SDK takes the phone's listeners off before it could report this
	emit(WebSocketClientEvent.PhoneRegistered, false);
}

/** Leaves nothing of the previous connection behind before a reconnect. */
async function resetSession(cli: Client) {
	isAgentSessionStale = Boolean(cli.agent);
	attemptErrors = [];
	await closeConnection(cli);
	stopPing(cli);
	await disconnectPhone(cli);
	refreshToken(cli);
}

/**
 * With the timer of the previous connection in place the SDK pings as soon as
 * the server says hello. Its deadline for the answer outlives an attempt that is
 * given up, and closes whatever socket the client has by then (KI-78).
 */
function stopPing(cli: Client) {
	const internals = cli as unknown as ClientInternals;
	if (internals.pingTimer) clearTimeout(internals.pingTimer);
	internals.pingTimer = null;
}

/** The user may have logged in again in another tab since the page was opened. */
function refreshToken(cli: Client) {
	const token = localStorage.getItem('access-token');
	if (token) (cli as unknown as ClientInternals)._config.token = token;
}

async function authenticate(cli: Client) {
	await cli.connect();
	await cli.auth();
}

async function authenticateInTime(cli: Client) {
	let timerId: number | undefined;
	const timeout = new Promise<never>((_, reject) => {
		timerId = window.setTimeout(
			() => reject(new Error('reconnect attempt timed out')),
			RECONNECT_ATTEMPT_TIMEOUT,
		);
	});
	try {
		await Promise.race([
			authenticate(cli),
			timeout,
		]);
	} catch (err) {
		await closeConnection(cli);
		throw err;
	} finally {
		clearTimeout(timerId);
	}
}

async function openConnection({ cli, force }: { cli: Client; force: boolean }) {
	if (force) {
		await resetSession(cli);
		await authenticateInTime(cli);
	} else {
		await authenticate(cli);
	}

	state.value = WebSocketConnectionState.Connected;
	// cancel (not just reset) so a backoff timer pending from a prior
	// disconnect can't later force-reconnect this healthy socket
	reconnector.cancel();

	emit(WebSocketClientEvent.AfterAuth, cli);
	for (const err of attemptErrors.splice(0)) {
		emit(WebSocketClientEvent.Error, err);
	}
}

/**
 * Connect + auth on the singleton. Idempotent: concurrent calls share one
 * in-flight promise; no-op when Connected unless `force`.
 */
export async function connect({
	force = false,
}: {
	force?: boolean;
} = {}): Promise<void> {
	const cli = getClient();

	if (!force && state.value === WebSocketConnectionState.Connected) {
		return;
	}
	if (connectPromise) return connectPromise;

	const reconnecting =
		force ||
		state.value === WebSocketConnectionState.Connected ||
		state.value === WebSocketConnectionState.Reconnecting;
	state.value = reconnecting
		? WebSocketConnectionState.Reconnecting
		: WebSocketConnectionState.Connecting;

	connectPromise = openConnection({
		cli,
		force,
	}).finally(() => {
		connectPromise = null;
	});
	await connectPromise;

	// outside the shared promise: a drop while the phone is still coming up has
	// to start a new attempt, not join this one
	await markAsyncPhoneRaw(cli);
	setWindowCli(cli);
}

export async function destroyClient() {
	if (!client.value) return;

	try {
		await client.value.destroy?.();
	} catch (e) {
		console.warn('[WS] destroy error', e);
	} finally {
		reconnector.cancel();
		client.value = null;
		isAgentSessionStale = false;
		state.value = WebSocketConnectionState.Disconnected;
		setWindowCli(null);
	}
}

async function reconnect() {
	try {
		await connect({
			force: true,
		});
	} catch (err) {
		if (!isUnauthorizedError(err)) {
			emit(WebSocketClientEvent.ReconnectFailed);
			throw err;
		}
		// resolves, so there are no more attempts: the answer would be the same
		state.value = WebSocketConnectionState.Disconnected;
		redirectToLogin();
	}
}

const reconnector = createReconnector(reconnect, {
	maxDelay: MAX_RECONNECT_DELAY,
});

function handleDisconnect() {
	if (client.value) rejectPendingRequests(client.value);

	// an attempt in progress fails by itself and is followed by the next one
	if (
		state.value === WebSocketConnectionState.Reconnecting ||
		state.value === WebSocketConnectionState.Disconnected
	) {
		return;
	}

	state.value = WebSocketConnectionState.Reconnecting;
	reconnector.schedule();
}

// SDK Client.latency() is marked private (looks unintentional — likely a backend
// oversight, not a real contract). Until it's exposed upstream, the cast lives
// here in one place instead of at every call site. WTEL-8733.
type WithLatency = {
	latency(): Promise<number>;
};

/**
 * Current socket round-trip latency (ms), read from the already-connected
 * singleton (the session is brought up once in the workspace store).
 */
export async function latency(): Promise<number> {
	return (getClient() as unknown as WithLatency).latency();
}

/**
 * Resolve the agent session (network) and wrap `agent` reactively (idempotent).
 * After a reconnect the session is read again: the status and the tasks may
 * have changed while the socket was down.
 */
export async function getAgentSession() {
	const cli = getClient();
	if (isAgentSessionStale) {
		await refreshAgentSession(cli);
		isAgentSessionStale = false;
		return cli.agent;
	}

	await cli.agentSession(); // populates cli.agent
	// Cast: reactive()'s UnwrapNestedRefs return type drops some Agent members.
	cli.agent = reactive(cli.agent) as typeof cli.agent;
	return cli.agent;
}

/** Settle the calls known before a reconnect with the ones just read. */
export function settleCalls(knownCalls: Call[]) {
	reconcileCalls({
		client: getClient(),
		knownCalls,
	});
}
