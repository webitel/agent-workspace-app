import type { Page } from '@playwright/test';

export const session = {
	user_id: '1',
	userId: '1',
	username: 'e2e-agent',
	preferred_username: 'e2e-agent',
	name: 'E2E Agent',
	domain: 'e2e.local',
	scope: [],
	permissions: [],
	license: [],
	roles: [],
};

/**
 * `routeAccessGuard` sends the user to `/access-denied` unless the app this
 * route belongs to (`WtApplication.Agent`) is enabled here. The app's routes
 * declare no `UiSection`, so app-level visibility is all that is checked.
 */
export const visibilityAccess = {
	agent: {
		_enabled: true,
	},
};

/**
 * `cc_agent_session` reply. The SDK's `Agent` constructor iterates `channels`
 * immediately, so an empty object throws and the workspace falls back to its
 * no-agent path — which would quietly disable the whole task feed in tests.
 */
export const agentSessionPayload = {
	agent_id: 1,
	channels: [],
	status: 'online',
	on_demand: false,
};

/** `cc_agent_tasks` reply — the agent's already-open tasks at session start. */
export const agentTasksPayload = {
	items: [],
};

export const helloPayload = {
	sock_id: 'e2e-sock',
	server_version: 'e2e',
	ping_interval: 0,
	session: {
		user_id: 1,
	},
	use_chat: false,
	b2bua: false,
};

/**
 * Intercepts every backend call the app shell makes on boot, so mocked tests
 * run without a reachable instance.
 */
export async function mockAppApis(page: Page) {
	await page.route('**/agent-workspace/config.json', async (route) => {
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: '{}',
		});
	});
	for (const path of [
		'config.local.json',
		'config.jsonc',
		'config.local.jsonc',
	]) {
		await page.route(`**/agent-workspace/${path}`, async (route) => {
			await route.fulfill({
				status: 404,
				body: '',
			});
		});
	}
	await page.route('**/api/userinfo', async (route) => {
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify(session),
		});
	});
	await page.route('**/api/role/metadata/access', async (route) => {
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify(visibilityAccess),
		});
	});
	await page.route('**/api/user/settings/**', async (route) => {
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify({
				timezone: 'UTC',
			}),
		});
	});
	// `getUserStatus` reads `data.presence.status` from `/user`
	await page.route('**/api/user', async (route) => {
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify({
				presence: {
					status: '',
				},
			}),
		});
	});
	await page.route('**/api/presence', async (route) => {
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: '{}',
		});
	});
	// the chats page's Active table lists threads at `/im/v1/threads`, and
	// chat-web-sdk reads them at `/v1/threads`; unmocked, the request reaches
	// the real instance, which answers 401, and the app redirects to its login
	await page.route(
		(url) => /\/api(\/im)?\/v1\/threads$/.test(url.pathname),
		async (route) => {
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify({
					items: [],
				}),
			});
		},
	);
	// the calls page lands on its Missed tab, which lists call history; unmocked,
	// the request reaches the real instance and its 401 sends the app to login
	await page.route('**/api/calls/history**', async (route) => {
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify({
				items: [],
			}),
		});
	});
	/**
	 * @author Oleksandr Palonnyi
	 * the system settings load at boot; unmocked, the request reaches the real
	 * instance, which answers 401, and the app redirects to its login. no item
	 * leaves every setting unset, the same as an instance that never set one
	 * [WS-192](https://webitel.atlassian.net/browse/WS-192)
	 */
	await page.route(
		(url) => url.pathname.endsWith('/api/settings'),
		async (route) => {
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify({
					items: [],
				}),
			});
		},
	);
	/**
	 * @author Oleksandr Palonnyi
	 * the chat account loads at boot and reached the real instance too. a 404
	 * keeps what the specs ran with so far: the account stays unknown, which the
	 * chat account store allows, and own messages are told by the user id
	 * [WS-192](https://webitel.atlassian.net/browse/WS-192)
	 */
	await page.route('**/api/v1/auth/token', async (route) => {
		await route.fulfill({
			status: 404,
			body: '',
		});
	});
}

/** Per-action reply bodies; everything unmodelled still gets an empty object. */
function replyFor(action?: string): object {
	switch (action) {
		case 'cc_agent_session':
			return agentSessionPayload;
		case 'cc_agent_tasks':
			return agentTasksPayload;
		default:
			return {};
	}
}

/**
 * Lets a spec push server-initiated frames once the app has connected.
 *
 * `channel` picks which socket the frame goes to: the app opens two, the
 * webitel-sdk one at `/ws` and the chat-web-sdk one at `/im/ws`.
 */
export interface MockedSocket {
	send(event: string, data: unknown, channel?: MockedSocketChannel): void;
	/**
	 * Pushes an event down the chat socket. It does not frame like `send`: the
	 * chat-web-sdk reads `{ payload: { <event>: ... } }` and camel-cases the keys,
	 * so `data` is written in snake_case like the backend does.
	 */
	sendChatEvent(event: string, data: unknown): void;
	/**
	 * Drops the chat socket the way a network blip does. Frames pushed until
	 * the app connects again are held and delivered to the new socket.
	 */
	dropChatSocket(): Promise<void>;
	/** Every request the app sent over a socket, oldest first. */
	requests: MockedSocketRequest[];
}

export interface MockedSocketRequest {
	channel: MockedSocketChannel;
	action?: string;
	data?: unknown;
}

export type MockedSocketChannel = 'main' | 'chat';

export async function mockAppWebSocket(page: Page): Promise<MockedSocket> {
	type RoutedSocket = Parameters<Parameters<Page['routeWebSocket']>[1]>[0];

	/*
	 * Keyed by channel, not a single slot. Both sockets match the same route, so
	 * a single slot silently pointed at whichever connected last — the chat one.
	 * Every call frame a spec pushed after that went to the wrong SDK and was
	 * dropped without a trace.
	 */
	const sockets: Partial<Record<MockedSocketChannel, RoutedSocket>> = {};
	const requests: MockedSocketRequest[] = [];
	// frames a spec pushed before the app finished connecting
	const queued: Partial<Record<MockedSocketChannel, string[]>> = {};

	const channelOf = (url: string): MockedSocketChannel =>
		/\/im\/ws\b/.test(url) ? 'chat' : 'main';

	// Do not intercept Vite HMR (`ws://localhost:...`).
	await page.routeWebSocket(/wss:\/\/.*\/(ws|im\/ws)/, (ws) => {
		const channel = channelOf(ws.url());
		sockets[channel] = ws;
		ws.onMessage((payload) => {
			const raw = typeof payload === 'string' ? payload : payload.toString();
			let message: {
				seq?: number;
				action?: string;
				data?: unknown;
			};
			try {
				message = JSON.parse(raw);
			} catch {
				return;
			}
			if (!message.seq) return;
			requests.push({
				channel,
				action: message.action,
				data: message.data,
			});
			ws.send(
				JSON.stringify({
					seq_reply: message.seq,
					status: 'OK',
					data: replyFor(message.action),
				}),
			);
		});

		// each socket is greeted the way its server does it. The chat socket's
		// `connected_event` is what completes the chat SDK's connect: without it
		// the SDK times the attempt out and reconnects in the middle of a spec.
		ws.send(
			JSON.stringify(
				channel === 'chat'
					? {
							payload: {
								connected_event: {},
							},
						}
					: {
							event: 'hello',
							data: helloPayload,
						},
			),
		);

		for (const frame of queued[channel]?.splice(0) ?? []) {
			ws.send(frame);
		}
	});

	const deliver = (channel: MockedSocketChannel, frame: string) => {
		const target = sockets[channel];
		if (target) {
			target.send(frame);
			return;
		}
		queued[channel] ??= [];
		queued[channel].push(frame);
	};

	return {
		requests,
		send(event, data, channel = 'main') {
			deliver(
				channel,
				JSON.stringify({
					event,
					data,
				}),
			);
		},
		sendChatEvent(event, data) {
			deliver(
				'chat',
				JSON.stringify({
					payload: {
						[event]: data,
					},
				}),
			);
		},
		async dropChatSocket() {
			const target = sockets.chat;
			sockets.chat = undefined;
			await target?.close();
		},
	};
}

/**
 * A `ringing` call frame, shaped the way `Client.handleCallEvents` expects so the
 * SDK builds a real `Call` from it.
 */
export function callRingingFrame({
	id = 'e2e-call-1',
	name = 'John Smith',
	number = '380671234678',
	queueName = 'Support',
	hideNumber = false,
	attemptId = 1,
	payload = {},
}: {
	id?: string;
	name?: string;
	number?: string;
	queueName?: string;
	hideNumber?: boolean;
	/** the queue attempt; a task distributed first under it becomes `call.task` */
	attemptId?: number;
	/** the call's variables, as the flow exported them */
	payload?: Record<string, string>;
} = {}) {
	return {
		call: {
			id,
			app_id: 'e2e',
			cc_app_id: '',
			event: 'ringing',
			timestamp: Date.now(),
			data: {
				direction: 'inbound',
				destination: number,
				from: {
					name,
					number,
					type: 'sip',
				},
				queue: {
					attempt_id: attemptId,
					member_id: '1',
					queue_id: '1',
					queue_name: queueName,
					queue_type: 'inbound',
					reporting: '',
				},
				params: {},
				payload,
				hide_number: hideNumber,
			},
		},
	};
}

/** An `active` frame: the call is answered, so it becomes an Active call. */
export function callActiveFrame({ id = 'e2e-call-1' }: { id?: string } = {}) {
	return {
		call: {
			id,
			app_id: 'e2e',
			cc_app_id: '',
			event: 'active',
			timestamp: Date.now(),
			data: {},
		},
	};
}

/**
 * A `hangup` frame for a call the SDK already knows about. The SDK drops the
 * call from its store, which is how an offer card goes away — the app never
 * removes one itself.
 */
export function callHangupFrame({ id = 'e2e-call-1' }: { id?: string } = {}) {
	return {
		call: {
			id,
			app_id: 'e2e',
			cc_app_id: '',
			event: 'hangup',
			timestamp: Date.now(),
			data: {
				cause: 'NORMAL_CLEARING',
				sip: 200,
			},
		},
	};
}

/**
 * The client of the mocked chats. The chat task names them by their messenger
 * id only (`sub`); the username comes with the thread's members.
 */
const CHAT_CLIENT = {
	id: 'm-client',
	contact: {
		name: 'Jane Doe',
		username: 'jane_doe',
		type: 'telegram',
		sub: 'client-1',
		iss: 'telegram',
	},
};

/** The queue the mocked chats come through. */
const CHAT_QUEUE = {
	id: '1',
	name: 'Chat support',
};

/**
 * Stubs chat-web-sdk's REST reads for one thread — the window loads the thread
 * and its first history page when a chat is opened.
 */
export async function mockChatThread(
	page: Page,
	{
		id,
		subject,
		messages = [],
	}: {
		id: string;
		subject: string;
		/** history, newest first (the API order), snake_case on the wire */
		messages?: Record<string, unknown>[];
	},
) {
	await page.route(`**/api/v1/threads/${id}`, async (route) => {
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify({
				id,
				subject,
				members: [
					CHAT_CLIENT,
				],
			}),
		});
	});
	await page.route(`**/api/v1/${id}/messages**`, async (route) => {
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify({
				items: messages,
			}),
		});
	});
	await serveListedThread(page, {
		id,
		subject,
		members: [
			CHAT_CLIENT,
		],
		queue: CHAT_QUEUE,
		last_msg: messages[0],
		unread_count: 0,
	});
}

/** Threads the chat list reads by id, per page, as `fetchThreads` returns them. */
const listedThreads = new WeakMap<Page, Map<string, Record<string, unknown>>>();

/**
 * Serves a thread to the chat list's previews, which read every listed chat
 * by id in `GET /v1/threads?ids=…` pages: its newest message (`last_msg`) and
 * unread count (`unread_count`), snake_case on the wire.
 */
export async function serveListedThread(
	page: Page,
	thread: Record<string, unknown> & {
		id: string;
	},
) {
	let threads = listedThreads.get(page);
	if (!threads) {
		const served = new Map<string, Record<string, unknown>>();
		threads = served;
		listedThreads.set(page, served);
		await page.route(
			(url) =>
				url.pathname.endsWith('/api/v1/threads') &&
				(url.searchParams.has('ids') || url.searchParams.has('ids[]')),
			async (route) => {
				const url = new URL(route.request().url());
				const ids = [
					...url.searchParams.getAll('ids'),
					...url.searchParams.getAll('ids[]'),
				].flatMap((value) => value.split(','));
				await route.fulfill({
					status: 200,
					contentType: 'application/json',
					body: JSON.stringify({
						items: ids.flatMap((threadId) => served.get(threadId) ?? []),
						next: false,
					}),
				});
			},
		);
	}
	threads.set(thread.id, thread);
}

/**
 * Stubs chat-web-sdk's variables read for one thread, answering in the shape
 * the backend does (see `unwrapEnvelope` in toInfoRows). Returns a handle so a
 * test can change what the next read sees — the tab re-reads on every visit —
 * or make it fail.
 */
export async function mockThreadVariables(
	page: Page,
	id: string,
	initial: Record<string, unknown> = {},
) {
	let variables = initial;
	let failWith: number | null = null;
	const requests: string[] = [];

	await page.route(`**/api/v1/threads/${id}/variables`, async (route) => {
		requests.push(route.request().url());
		if (failWith !== null) {
			await route.fulfill({
				status: failWith,
				contentType: 'application/json',
				body: JSON.stringify({
					message: 'e2e failure',
				}),
			});
			return;
		}
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify({
				thread_id: id,
				variables: Object.fromEntries(
					Object.entries(variables).map(([key, value]) => [
						key,
						// the real API wraps what was stored in a { value } envelope of its
						// own, inside the entry's `value`
						{
							value: {
								value,
							},
						},
					]),
				),
			}),
		});
	});

	return {
		requests,
		set(next: Record<string, unknown>) {
			variables = next;
			failWith = null;
		},
		fail(status: number) {
			failWith = status;
		},
	};
}

/**
 * A `channel` frame for a chat task — what `Agent.onChannelEvent` consumes. The
 * status picks the lifecycle step: `distribute` creates the task, `bridged`
 * marks it taken, `form` delivers a processing form, `processing` starts
 * post-processing, `wrap_time` drops the task.
 */
export function chatTaskFrame(
	status: string,
	{
		attemptId = 101,
		...extra
	}: {
		attemptId?: number;
		[key: string]: unknown;
	} = {},
) {
	return {
		status,
		attempt_id: attemptId,
		timestamp: Date.now(),
		...extra,
	};
}

/** The `distribute` payload of an `im` task bound to a chat thread. */
export function chatDistribute({
	threadId = 'e2e-thread-1',
	subject = 'Jane Doe',
	variables = {},
}: {
	threadId?: string;
	subject?: string;
	/** the task's own variables, as the queue attached them */
	variables?: Record<string, string>;
} = {}) {
	return {
		app_id: 'e2e',
		channel: 'im',
		queue_id: 1,
		queue_name: CHAT_QUEUE.name,
		member_name: subject,
		has_form: false,
		has_reporting: false,
		variables,
		communication: {
			destination: CHAT_CLIENT.contact.sub,
			thread: {
				id: threadId,
				subject,
				last_msg: 'Hi, I need help',
			},
		},
	};
}
