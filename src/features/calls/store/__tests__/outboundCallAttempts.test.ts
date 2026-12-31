import { createTestingPinia } from '@pinia/testing';
import { setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type EffectScope, effectScope, nextTick, reactive } from 'vue';
import { type Call, CallDirection } from 'webitel-sdk';

import { OutboundCallStatus } from '../../enums/OutboundCallStatus.enum';
import type { DialedCallIds } from '../../types/DialedCallIds.types';
import { useOutboundCallAttemptsStore } from '../outboundCallAttempts';

/**
 * @author Oleksandr Palonnyi
 * The calls store is replaced by its public surface: dialling and hanging up
 * are covered by its own suite, here only the attempts' bookkeeping matters.
 * [WTEL-WS-13](https://webitel.atlassian.net/browse/WTEL-WS-13)
 */
const callsStore = reactive({
	callList: [] as Call[],
	isOutboundCallRequestPending: false,
	call: vi.fn(
		async (_request: {
			destination: string;
		}): Promise<DialedCallIds | null> => ({
			sipId: 'abcfromtag',
		}),
	),
	hangup: vi.fn(async (_callId: string) => undefined),
	toggleMute: vi.fn(async (_callId: string) => undefined),
});

vi.mock('../calls', () => ({
	useCallsStore: () => callsStore,
}));

/**
 * @author Oleksandr Palonnyi
 * Reactive like the SDK's `callStore` entries, so field changes reach the
 * derived status the same way they do in the app.
 * [WTEL-WS-13](https://webitel.atlassian.net/browse/WTEL-WS-13)
 */
const buildCall = (overrides: Partial<Call> = {}): Call =>
	reactive({
		id: 'outbound-1',
		direction: CallDirection.Outbound,
		sipId: 'abc',
		isFromThisInstance: () => false,
		answeredAt: 0,
		hangupAt: 0,
		...overrides,
	}) as unknown as Call;

let watchersScope: EffectScope;

function setup() {
	const store = useOutboundCallAttemptsStore();
	watchersScope.run(() => store.initialize());
	return store;
}

function keepDialRequestOpen() {
	let resolveRequest: (dialedCallIds: DialedCallIds | null) => void = () => {};
	callsStore.call.mockImplementationOnce(
		() =>
			new Promise<DialedCallIds | null>((resolve) => {
				resolveRequest = resolve;
			}),
	);
	return (dialedCallIds: DialedCallIds | null) => resolveRequest(dialedCallIds);
}

function dialsReturnSipIds(...sipIds: string[]) {
	for (const sipId of sipIds) {
		callsStore.call.mockResolvedValueOnce({
			sipId: `${sipId}fromtag`,
		});
	}
}

async function ring(call: Call) {
	callsStore.callList = [
		...callsStore.callList,
		call,
	];
	await nextTick();
}

describe('useOutboundCallAttemptsStore', () => {
	beforeEach(() => {
		watchersScope = effectScope();
		setActivePinia(
			createTestingPinia({
				stubActions: false,
			}),
		);
		callsStore.callList = [];
		callsStore.isOutboundCallRequestPending = false;
		callsStore.call.mockReset();
		callsStore.call.mockResolvedValue({
			sipId: 'abcfromtag',
		});
		callsStore.hangup.mockClear();
		callsStore.toggleMute.mockClear();
	});

	/**
	 * @author Oleksandr Palonnyi
	 * `callsStore` is shared by all tests, so watchers left running would react to the
	 * calls of the next ones and hang them up for hidden attempts of an earlier test.
	 * `$dispose()` does not stop them: `initialize` starts them outside the store's scope
	 * [WS-155](https://webitel.atlassian.net/browse/WS-155) [NWS][FE] Відкривати плажку активного дзвінка в розгорнутому стані після прийняття вихідного дзвінка
	 */
	afterEach(() => {
		watchersScope.stop();
	});

	it('has no attempts by default', () => {
		const store = setup();

		expect(store.attempts).toEqual([]);
	});

	it('is dialing until the platform reports the call', async () => {
		const store = setup();

		await store.start('100');

		expect(callsStore.call).toHaveBeenCalledWith({
			destination: '100',
		});
		expect(store.attempts).toHaveLength(1);
		expect(store.attempts[0].status).toBe(OutboundCallStatus.Dialing);
	});

	it('follows the outbound call that appears after dialling', async () => {
		const store = setup();
		await store.start('100');

		const call = buildCall();
		await ring(call);

		expect(store.attempts[0].placedCall).toStrictEqual(call);
		expect(store.attempts[0].status).toBe(OutboundCallStatus.Ringing);
	});

	it('ignores calls that existed before dialling and inbound calls', async () => {
		callsStore.callList = [
			buildCall({
				id: 'already-there',
			}),
		];
		const store = setup();
		await store.start('100');

		await ring(
			buildCall({
				id: 'inbound',
				direction: CallDirection.Inbound,
			}),
		);

		expect(store.attempts[0].placedCall).toBeNull();
	});

	it('drops the attempt when the call could not be placed', async () => {
		callsStore.call.mockResolvedValue(null);
		const store = setup();

		await store.start('100');

		expect(store.attempts).toEqual([]);
	});

	it('ignores dialling while another request is in flight', async () => {
		callsStore.isOutboundCallRequestPending = true;
		const store = setup();

		await store.start('100');

		expect(callsStore.call).not.toHaveBeenCalled();
		expect(store.attempts).toEqual([]);
	});

	it('closes the attempt without hanging up once the callee picks up', async () => {
		const store = setup();
		await store.start('100');
		const call = buildCall();
		await ring(call);

		call.answeredAt = 1000;
		await nextTick();

		expect(store.attempts).toEqual([]);
		expect(callsStore.hangup).not.toHaveBeenCalled();
	});

	it('announces the call its dial named when the callee picks up', async () => {
		const store = setup();
		const onAnswered = vi.fn();
		store.onAttemptAnswered(onAnswered);
		await store.start('100');
		const call = buildCall();
		await ring(call);

		call.answeredAt = 1000;
		await nextTick();

		expect(store.attempts).toEqual([]);
		expect(onAnswered).toHaveBeenCalledTimes(1);
		expect(onAnswered).toHaveBeenCalledWith('outbound-1');
	});

	it('announces nothing for a call that is not an attempt of this tab', async () => {
		const store = setup();
		const onAnswered = vi.fn();
		store.onAttemptAnswered(onAnswered);

		await ring(
			buildCall({
				answeredAt: 1000,
			}),
		);

		expect(onAnswered).not.toHaveBeenCalled();
	});

	it('announces nothing when the attempt ends unanswered', async () => {
		const store = setup();
		const onAnswered = vi.fn();
		store.onAttemptAnswered(onAnswered);
		await store.start('100');
		const call = buildCall();
		await ring(call);

		call.hangupAt = 2000;
		await nextTick();

		expect(onAnswered).not.toHaveBeenCalled();
	});

	/**
	 * @author Oleksandr Palonnyi
	 * The SDK drops the call on `Destroy`; No answer must survive that.
	 * [WTEL-WS-13](https://webitel.atlassian.net/browse/WTEL-WS-13)
	 */
	it('keeps no answer after the call leaves the call list', async () => {
		const store = setup();
		await store.start('100');
		const call = buildCall();
		await ring(call);

		call.hangupAt = 2000;
		callsStore.callList = [];
		await nextTick();

		expect(store.attempts[0].status).toBe(OutboundCallStatus.NoAnswer);
		expect(store.attempts[0].destination).toBe('100');
	});

	it('keeps the unanswered card when retried while a dial request is open', async () => {
		const store = setup();
		await store.start('100');
		const call = buildCall();
		await ring(call);
		call.hangupAt = 1000;
		await nextTick();
		expect(store.attempts[0].status).toBe(OutboundCallStatus.NoAnswer);
		callsStore.isOutboundCallRequestPending = true;

		await store.retry(store.attempts[0].id);

		expect(store.attempts).toHaveLength(1);
		expect(store.attempts[0].status).toBe(OutboundCallStatus.NoAnswer);
		expect(callsStore.call).toHaveBeenCalledTimes(1);
	});

	it('retries the same number after no answer', async () => {
		const store = setup();
		await store.start('100');
		const call = buildCall();
		await ring(call);
		call.hangupAt = 2000;
		await nextTick();

		await store.retry(store.attempts[0].id);

		expect(callsStore.call).toHaveBeenLastCalledWith({
			destination: '100',
		});
		expect(store.attempts).toHaveLength(1);
		expect(store.attempts[0].status).toBe(OutboundCallStatus.Dialing);
	});

	it('does not retry a call that is still ringing', async () => {
		const store = setup();
		await store.start('100');
		await ring(buildCall());

		await store.retry(store.attempts[0].id);

		expect(callsStore.call).toHaveBeenCalledTimes(1);
	});

	it('hangs up the ringing call and closes the attempt', async () => {
		const store = setup();
		await store.start('100');
		await ring(buildCall());

		await store.hangup(store.attempts[0].id);

		expect(callsStore.hangup).toHaveBeenCalledWith('outbound-1');
		expect(store.attempts).toEqual([]);
	});

	it('closes at once when hung up before the call rang', async () => {
		const store = setup();
		await store.start('100');

		await store.hangup(store.attempts[0].id);

		expect(store.attempts).toEqual([]);
	});

	it('hangs up the call that rings after an early hangup instead of following it', async () => {
		const store = setup();
		await store.start('100');
		await store.hangup(store.attempts[0].id);

		await ring(buildCall());

		expect(callsStore.hangup).toHaveBeenCalledWith('outbound-1');
		expect(store.attempts).toEqual([]);
	});

	it('previews the typed number until the call rings', async () => {
		const store = setup();

		await store.start('+1 202 341 7842');

		expect(store.attempts[0].preview).toEqual({
			name: undefined,
			number: '+1 202 341 7842',
		});
	});

	it('previews what the platform resolved once the call rings', async () => {
		const store = setup();
		await store.start('+1 202 341 7842');

		await ring(
			buildCall({
				displayName: 'Emily Johnson',
				displayNumber: '+12023417842',
			}),
		);

		expect(store.attempts[0].preview).toEqual({
			name: 'Emily Johnson',
			number: '+12023417842',
		});
	});

	it('toggles the microphone of the placed call', async () => {
		const store = setup();
		await store.start('100');
		await ring(buildCall());

		await store.toggleMute(store.attempts[0].id);

		expect(callsStore.toggleMute).toHaveBeenCalledWith('outbound-1');
	});

	it('has nothing to mute before the call rings', async () => {
		const store = setup();
		await store.start('100');

		await store.toggleMute(store.attempts[0].id);

		expect(callsStore.toggleMute).not.toHaveBeenCalled();
		expect(store.attempts[0].isMuted).toBe(false);
	});

	it('clears a finished attempt', async () => {
		const store = setup();
		await store.start('100');
		const call = buildCall();
		await ring(call);
		call.hangupAt = 2000;
		await nextTick();

		store.clearAttempt(store.attempts[0].id);

		expect(store.attempts).toEqual([]);
	});

	describe('with several attempts', () => {
		it('keeps the first attempt when the agent dials again', async () => {
			dialsReturnSipIds('first', 'second');
			const store = setup();
			await store.start('100');
			await ring(
				buildCall({
					id: 'first-call',
					sipId: 'first',
				}),
			);

			await store.start('200');

			expect(store.attempts.map(({ destination }) => destination)).toEqual([
				'100',
				'200',
			]);
			expect(store.attempts[0].placedCall?.id).toBe('first-call');
			expect(store.attempts[1].status).toBe(OutboundCallStatus.Dialing);
		});

		it('gives each attempt the call its dial named, whichever rings first', async () => {
			dialsReturnSipIds('first', 'second');
			const store = setup();
			await store.start('100');
			await store.start('200');

			await ring(
				buildCall({
					id: 'second-call',
					sipId: 'second',
				}),
			);
			await ring(
				buildCall({
					id: 'first-call',
					sipId: 'first',
				}),
			);

			expect(store.attempts.map(({ placedCall }) => placedCall?.id)).toEqual([
				'first-call',
				'second-call',
			]);
		});

		it('does not hand an earlier attempt call to a later attempt', async () => {
			dialsReturnSipIds('first', 'second');
			const store = setup();
			await store.start('100');
			const firstCall = buildCall({
				id: 'first-call',
				sipId: 'first',
			});
			await ring(firstCall);
			await store.start('200');

			firstCall.answeredAt = 1000;
			await nextTick();

			expect(store.attempts).toHaveLength(1);
			expect(store.attempts[0].destination).toBe('200');
			expect(store.attempts[0].placedCall).toBeNull();
		});

		it('hangs up only the attempt it was asked to', async () => {
			dialsReturnSipIds('first', 'second');
			const store = setup();
			await store.start('100');
			await ring(
				buildCall({
					id: 'first-call',
					sipId: 'first',
				}),
			);
			await store.start('200');
			await ring(
				buildCall({
					id: 'second-call',
					sipId: 'second',
				}),
			);

			await store.hangup(store.attempts[0].id);

			expect(callsStore.hangup).toHaveBeenCalledTimes(1);
			expect(callsStore.hangup).toHaveBeenCalledWith('first-call');
			expect(store.attempts.map(({ destination }) => destination)).toEqual([
				'200',
			]);
		});

		it('keeps a later attempt when an earlier one is hung up before it rang', async () => {
			dialsReturnSipIds('first', 'second');
			const store = setup();
			await store.start('100');
			await store.start('200');
			await store.hangup(store.attempts[0].id);

			await ring(
				buildCall({
					id: 'first-call',
					sipId: 'first',
				}),
			);
			await ring(
				buildCall({
					id: 'second-call',
					sipId: 'second',
				}),
			);

			expect(callsStore.hangup).toHaveBeenCalledTimes(1);
			expect(callsStore.hangup).toHaveBeenCalledWith('first-call');
			expect(store.attempts).toHaveLength(1);
			expect(store.attempts[0].placedCall?.id).toBe('second-call');
		});
	});

	describe('with a web phone', () => {
		const foreignCall = () =>
			buildCall({
				id: 'foreign-call',
				sipId: 'xyz',
			});

		it('follows its own call when it rings after one dialled elsewhere', async () => {
			const store = setup();
			await store.start('100');
			await ring(foreignCall());
			expect(store.attempts[0].status).toBe(OutboundCallStatus.Dialing);

			await ring(buildCall());
			expect(store.attempts[0].placedCall?.id).toBe('outbound-1');
		});

		it('announces nothing when a call dialled elsewhere is answered while its own has not rung', async () => {
			const store = setup();
			const onAnswered = vi.fn();
			store.onAttemptAnswered(onAnswered);
			await store.start('100');
			const call = foreignCall();
			await ring(call);

			call.answeredAt = 1000;
			await nextTick();

			expect(store.attempts[0].status).toBe(OutboundCallStatus.Dialing);
			expect(onAnswered).not.toHaveBeenCalled();
		});

		it('hangs up only its own call after an early hangup', async () => {
			const store = setup();
			await store.start('100');
			await store.hangup(store.attempts[0].id);

			await ring(foreignCall());
			await ring(buildCall());

			expect(callsStore.hangup).toHaveBeenCalledTimes(1);
			expect(callsStore.hangup).toHaveBeenCalledWith('outbound-1');
			expect(store.attempts).toEqual([]);
		});

		it('does not hang up a later call after the early hangup of a dial that failed', async () => {
			const resolveRequest = keepDialRequestOpen();
			const store = setup();
			const dialling = store.start('100');
			await store.hangup(store.attempts[0].id);
			resolveRequest(null);
			await dialling;

			await ring(
				buildCall({
					id: 'later-call',
					isFromThisInstance: () => true,
				}),
			);

			expect(callsStore.hangup).not.toHaveBeenCalled();
		});
	});

	/**
	 * @author Oleksandr Palonnyi
	 * `call_invite` replies only after the agent's own device answers, so the call rings,
	 * and may even be answered, while the request is still open (that order is checked live).
	 * KNOWN-ISSUE(KI-75, WS-155): that the call carries the tab's socket id is not
	 * [WS-155](https://webitel.atlassian.net/browse/WS-155) [NWS][FE] Відкривати плажку активного дзвінка в розгорнутому стані після прийняття вихідного дзвінка
	 */
	describe('without a web phone', () => {
		const ownCall = () =>
			buildCall({
				id: 'own-call',
				sipId: null,
				isFromThisInstance: () => true,
			});

		it('shows ringing before the dial request resolves and keeps the call after', async () => {
			const resolveRequest = keepDialRequestOpen();
			const store = setup();
			const dialling = store.start('100');

			await ring(ownCall());
			expect(store.attempts[0].status).toBe(OutboundCallStatus.Ringing);

			resolveRequest({
				callId: 'own-call',
			});
			await dialling;
			expect(store.attempts[0].placedCall?.id).toBe('own-call');
		});

		it('takes a call that rang without a socket id once the dial returns its id', async () => {
			const resolveRequest = keepDialRequestOpen();
			const store = setup();
			const dialling = store.start('100');
			await ring(
				buildCall({
					id: 'own-call',
					sipId: null,
				}),
			);
			expect(store.attempts[0].status).toBe(OutboundCallStatus.Dialing);

			resolveRequest({
				callId: 'own-call',
			});
			await dialling;

			expect(store.attempts[0].placedCall?.id).toBe('own-call');
		});

		it('swaps the call it took for the one its dial names', async () => {
			const resolveRequest = keepDialRequestOpen();
			const store = setup();
			const dialling = store.start('100');
			await ring(
				buildCall({
					id: 'other-call',
					sipId: null,
					isFromThisInstance: () => true,
				}),
			);
			await ring(ownCall());
			expect(store.attempts[0].placedCall?.id).toBe('other-call');

			resolveRequest({
				callId: 'own-call',
			});
			await dialling;

			expect(store.attempts[0].placedCall?.id).toBe('own-call');
		});

		it('announces only the call its dial names after it held another', async () => {
			const resolveRequest = keepDialRequestOpen();
			const store = setup();
			const onAnswered = vi.fn();
			store.onAttemptAnswered(onAnswered);
			const dialling = store.start('100');
			const otherCall = buildCall({
				id: 'other-call',
				sipId: null,
				isFromThisInstance: () => true,
			});
			const call = ownCall();
			await ring(otherCall);
			await ring(call);
			expect(store.attempts[0].placedCall?.id).toBe('other-call');
			resolveRequest({
				callId: 'own-call',
			});
			await dialling;

			otherCall.answeredAt = 1000;
			await nextTick();
			expect(onAnswered).not.toHaveBeenCalled();

			call.answeredAt = 2000;
			await nextTick();
			expect(onAnswered).toHaveBeenCalledTimes(1);
			expect(onAnswered).toHaveBeenCalledWith('own-call');
		});

		it('hangs up its own call, not one from another tab, after an early hangup', async () => {
			keepDialRequestOpen();
			const store = setup();
			store.start('100');
			await store.hangup(store.attempts[0].id);

			await ring(
				buildCall({
					id: 'other-tab-call',
					sipId: null,
				}),
			);
			await ring(ownCall());

			expect(callsStore.hangup).toHaveBeenCalledTimes(1);
			expect(callsStore.hangup).toHaveBeenCalledWith('own-call');
		});

		it('announces the call once when the agent device answers before the request resolves', async () => {
			const resolveRequest = keepDialRequestOpen();
			const store = setup();
			const onAnswered = vi.fn();
			store.onAttemptAnswered(onAnswered);
			const dialling = store.start('100');
			const call = ownCall();
			await ring(call);
			expect(store.attempts[0].status).toBe(OutboundCallStatus.Ringing);

			call.answeredAt = 1000;
			await nextTick();
			expect(onAnswered).toHaveBeenCalledWith('own-call');

			resolveRequest({
				callId: 'own-call',
			});
			await dialling;
			await nextTick();
			expect(onAnswered).toHaveBeenCalledTimes(1);
		});

		it('announces a call answered without a socket id once the dial returns its id', async () => {
			const resolveRequest = keepDialRequestOpen();
			const store = setup();
			const onAnswered = vi.fn();
			store.onAttemptAnswered(onAnswered);
			const dialling = store.start('100');
			await ring(
				buildCall({
					id: 'own-call',
					sipId: null,
					answeredAt: 1000,
				}),
			);
			expect(onAnswered).not.toHaveBeenCalled();

			resolveRequest({
				callId: 'own-call',
			});
			await dialling;
			await nextTick();

			expect(onAnswered).toHaveBeenCalledTimes(1);
			expect(onAnswered).toHaveBeenCalledWith('own-call');
		});

		it('closes for good when the agent device answers before the request resolves', async () => {
			const resolveRequest = keepDialRequestOpen();
			const store = setup();
			const dialling = store.start('100');
			const call = ownCall();
			await ring(call);
			expect(store.attempts).toHaveLength(1);

			call.answeredAt = 1000;
			await nextTick();
			resolveRequest({
				callId: 'own-call',
			});
			await dialling;

			expect(store.attempts).toEqual([]);
			expect(callsStore.hangup).not.toHaveBeenCalled();
		});
	});
});
