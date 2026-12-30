import { eventBus } from '@webitel/ui-sdk/scripts';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, getCurrentScope, ref, watch } from 'vue';
import {
	type Call,
	CallActions,
	DeviceNotAllowPermissionError,
} from 'webitel-sdk';
import { useWebSocketClient } from '../../../app/api/socket/composables/useWebSocketClient';
import i18n from '../../../app/locale/i18n';
import { router } from '../../../app/router';
import { useOffersStore } from '../../../ui/notifications/modules/offers/store/offers';
import { OfferKind } from '../../../ui/notifications/modules/offers/types/Offer.types';
import { CallsRouteName } from '../../../ui/pages/modules/calls/enums/CallsRouteName.enum';
import { useCallAudio } from '../composables/useCallAudio';
import { getStunEnabled } from '../scripts/getStunEnabled';
import { hasCallWindow } from '../scripts/hasCallWindow';
import { isActiveCall } from '../scripts/isActiveCall';
import { isCallAudible } from '../scripts/isCallAudible';
import { isIncomingCallOffer } from '../scripts/isIncomingCallOffer';
import { isRingingConsultCall } from '../scripts/isRingingConsultCall';
import { isMicrophoneAllowed } from '../scripts/mediaPermissions';
import { notifyCallError } from '../scripts/notifyCallError';
import { sanitizeDestination } from '../scripts/sanitizeDestination';
import { toCallOfferContent } from '../scripts/toCallOfferContent';
import { toDialedCallIds } from '../scripts/toDialedCallIds';
import type { DialedCallIds } from '../types/DialedCallIds.types';

/**
 * Call feed coordinator.
 *
 * Offers are *derived*, not pushed: `incomingOffers` filters the SDK's reactive
 * call store, so a call leaves the list on every terminal path — answered,
 * hung up, abandoned, redistributed, answered on another device — without us
 * enumerating call actions. The watcher only translates that delta into
 * notifications-module calls.
 */
export const useCallsStore = defineStore('calls', () => {
	// captured during setup so a watcher started from an action belongs to the
	// store and stops with `$dispose()`
	const storeScope = getCurrentScope();

	const { getClient, calls, settleCalls } = useWebSocketClient();
	const offersStore = useOffersStore();

	const { playRemoteAudio, stopRemoteAudio } = useCallAudio();

	const isOutboundCallRequestPending = ref(false);

	const callIdsWithHoldRequestPending = new Set<string>();

	let isInitialized = false;

	// Return targets by call id: where the agent was when they accepted each
	// call here. Not reactive — only the call's workspace reads one, once, when
	// the window closes.
	const returnTargets = new Map<string, string>();

	const callList = computed<Call[]>(() => calls.value ?? []);

	const incomingOffers = computed(() =>
		callList.value.filter(isIncomingCallOffer),
	);

	const activeCalls = computed(() => callList.value.filter(isActiveCall));

	const ringingConsultCalls = computed(() =>
		callList.value.filter((call) => isRingingConsultCall(call, callList.value)),
	);

	// Active calls plus the ended ones still in post-processing (WS-91).
	const windowedCalls = computed(() => callList.value.filter(hasCallWindow));

	const isCallInProgress = computed(() => callList.value.some(isCallAudible));

	// TECH-DEBT(TD-21): placeholder: the badge always reads 3
	// TODO: замінити на реальний підрахунок нових/пропущених дзвінків
	const newCallsCount = computed(() => 3);

	function getCallById(callId: string): Call | undefined {
		return callList.value.find((call) => call.id === callId);
	}

	/**
	 * Resolves `false` when nothing was answered: the call is gone, the mic is
	 * blocked, or the SDK has no line of its own to answer on (no web device).
	 */
	async function answer(callId: string): Promise<boolean> {
		const call = getCallById(callId);
		if (!call?.allowAnswer) return false;

		if (!(await ensureMicrophoneAllowed())) return false;

		await holdOtherLiveCalls(callId);
		return call.answer({
			audio: true,
			disableStun: !getStunEnabled(),
		});
	}

	/**
	 * Accepting an inbound offer here is the one thing that takes the agent to
	 * the call's window by itself; a call connected any other way waits in the
	 * dock (WS-87). Where they were is kept as the call's Return target.
	 */
	async function acceptOffer(callId: string) {
		/**
		 * @author Oleksandr Palonnyi
		 * accepting from the offer's own window leaves everything as it is: the
		 * agent is already where the call opens, and the target taken when they
		 * opened it stands. Taking one here would make that window its own target
		 * [WS-105](https://webitel.atlassian.net/browse/WS-105)
		 */
		if (isOnCallWindow(callId)) {
			await answer(callId);
			return;
		}

		rememberReturnTarget(callId);
		if (!(await answer(callId))) {
			returnTargets.delete(callId);
			return;
		}
		// KNOWN-ISSUE(KI-6, WS-32): opens the Call window, against AC_14.01.02
		openWindowOnceConnected(callId);
	}

	function isOnCallWindow(callId: string): boolean {
		const route = router.currentRoute.value;
		return (
			route.name === CallsRouteName.CallWindow && route.params.callId === callId
		);
	}

	/**
	 * Clicking the offer card's body opens the call's window to look at the call
	 * before answering it (AC_13.08.01); declining there, or the call leaving,
	 * takes the agent back to where they clicked from.
	 * [WS-105](https://webitel.atlassian.net/browse/WS-105)
	 */
	function openOfferWindow(callId: string) {
		rememberReturnTarget(callId);
		router.push({
			name: CallsRouteName.CallWindow,
			params: {
				callId,
			},
		});
	}

	function rememberReturnTarget(callId: string) {
		// a target is only ever taken while its window is open, so one whose call
		// has gone is never going to be
		for (const id of returnTargets.keys()) {
			if (!getCallById(id)) returnTargets.delete(id);
		}

		returnTargets.set(callId, router.currentRoute.value.fullPath);
	}

	/**
	 * @author Oleksandr Palonnyi
	 * a target taken by opening the offer's window belongs to that visit: left in
	 * place after the agent walks away, a pickup elsewhere (desk phone, another tab)
	 * would later close the call's window onto a screen they were on long ago.
	 * A connected call keeps its target, it is the one the window gives way to
	 * [WS-105](https://webitel.atlassian.net/browse/WS-105)
	 */
	function forgetReturnTargetOfUnansweredCall(callId: string) {
		if (hasCallWindow(getCallById(callId))) return;

		returnTargets.delete(callId);
	}

	function openWindowOnceConnected(callId: string) {
		const phase = () => {
			const call = getCallById(callId);
			if (!call) return 'gone';
			return hasCallWindow(call) ? 'connected' : 'ringing';
		};

		const settle = (value: ReturnType<typeof phase>) => {
			if (value === 'ringing') return false;
			if (value === 'connected') {
				router.push({
					name: CallsRouteName.CallWindow,
					params: {
						callId,
					},
				});
			} else {
				returnTargets.delete(callId);
			}
			return true;
		};

		if (settle(phase())) return;
		const register = () =>
			watch(phase, (value) => {
				if (settle(value)) stop?.();
			});
		const stop = storeScope ? storeScope.run(register) : register();
	}

	function takeReturnTarget(callId: string): string | undefined {
		const target = returnTargets.get(callId);
		returnTargets.delete(callId);
		return target;
	}

	/**
	 * @author Oleksandr Palonnyi
	 * the agent talks on one call at a time and the rest wait on hold, as in
	 * cc-workspaces (HOLD_OTHER_CALLS); the SDK does not hold the others when a
	 * call goes live, so every action that makes a call live does it here.
	 * A call that refuses to hold must not block that action: the agent can
	 * still put it on hold by hand, but a call left unanswered is lost
	 * [WS-23](https://webitel.atlassian.net/browse/WS-23)
	 */
	// TECH-DEBT(TD-10): held calls are not resumed on a refusal
	async function holdOtherLiveCalls(exceptCallId?: string) {
		const liveCalls = callList.value.filter(
			(existingCall) =>
				existingCall.id !== exceptCallId &&
				existingCall.active &&
				!existingCall.isHold &&
				existingCall.allowHold,
		);

		try {
			await Promise.all(liveCalls.map((liveCall) => liveCall.hold()));
		} catch (err) {
			console.warn('[calls] holding the other calls failed', err);
			notifyCallError('holdToggleFailed');
		}
	}

	async function call({
		destination: rawDestination,
	}: {
		destination: string;
	}): Promise<DialedCallIds | null> {
		const destination = sanitizeDestination(rawDestination);
		/**
		 * @author Oleksandr Palonnyi
		 * The request can stay open for seconds while the browser waits on the
		 * microphone permission prompt, and a second call in that window would dial twice
		 * [WTEL-WS-13](https://webitel.atlassian.net/browse/WTEL-WS-13)
		 */
		if (!destination || isOutboundCallRequestPending.value) return null;

		isOutboundCallRequestPending.value = true;
		try {
			if (!(await ensureMicrophoneAllowed())) return null;

			await holdOtherLiveCalls();
			const dialResult = await getClient().call({
				destination,
				params: {
					disableStun: !getStunEnabled(),
				},
			});
			return toDialedCallIds(dialResult);
		} catch (err) {
			console.error('[calls] outbound call failed', err);
			eventBus.$emit('notification', {
				type: 'error',
				text: i18n.global.t('error.calls.outboundCallFailed'),
			});
			return null;
		} finally {
			isOutboundCallRequestPending.value = false;
		}
	}

	async function hangup(callId: string) {
		const call = getCallById(callId);
		if (!call?.allowHangup) return;

		try {
			await call.hangup();
		} catch (err) {
			console.warn('[calls] hangup failed', err);
		}
	}

	async function toggleMute(callId: string) {
		const call = getCallById(callId);
		if (!call?.allowHangup) return;

		try {
			await call.mute(!call.muted);
		} catch (err) {
			console.warn('[calls] mute toggle failed', err);
		}
	}

	async function toggleHold(callId: string) {
		const call = getCallById(callId);
		/**
		 * @author Oleksandr Palonnyi
		 * the SDK splits the permission: `allowHold` is false once the call is on
		 * hold, and releasing it is gated by `allowUnHold`, so checking only
		 * `allowHold` made a held call impossible to resume
		 * [WS-23](https://webitel.atlassian.net/browse/WS-23)
		 */
		if (!call?.allowHold && !call?.allowUnHold) return;

		/**
		 * @author Oleksandr Palonnyi
		 * `allowHold` / `allowUnHold` only flip once the SDK has applied the
		 * toggle, so a second click while the first request is in flight passes
		 * the check above and would flip the call back or raise a false error
		 * [WS-23](https://webitel.atlassian.net/browse/WS-23)
		 */
		if (callIdsWithHoldRequestPending.has(callId)) return;

		callIdsWithHoldRequestPending.add(callId);
		try {
			if (call.isHold) await holdOtherLiveCalls(callId);
			await call.toggleHold();
		} catch (err) {
			console.warn('[calls] hold toggle failed', err);
			notifyCallError('holdToggleFailed');
		} finally {
			callIdsWithHoldRequestPending.delete(callId);
		}
	}

	/**
	 * @author Oleksandr Palonnyi
	 * joins two Active calls to each other (AC_14.02.07), whichever side started
	 * them. resolves true once the backend accepted it. nothing is closed here:
	 * per BA the two connected calls stay active and a queue call goes on to
	 * post-processing like any ended call, so the windows follow the call list.
	 * Whether `bridgeTo` needs one of the calls held is not verified on a live
	 * instance
	 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
	 */
	async function bridgeCalls(
		callId: string,
		otherCallId: string,
	): Promise<boolean> {
		const call = getCallById(callId);
		const otherCall = getCallById(otherCallId);
		if (
			callId === otherCallId ||
			!isActiveCall(call) ||
			!isActiveCall(otherCall)
		) {
			return false;
		}

		try {
			// KNOWN-ISSUE(KI-54, WS-95): unverified on a live call
			await call.bridgeTo(otherCall);
			return true;
		} catch (err) {
			console.warn('[calls] bridging the calls failed', err);
			notifyCallError('bridgeFailed');
			return false;
		}
	}

	async function sendDtmf(callId: string, digit: string) {
		const call = getCallById(callId);
		if (!call?.allowDtmf) return;

		try {
			await call.sendDTMF(digit);
		} catch (err) {
			console.warn('[calls] dtmf failed', err);
			notifyCallError('dtmfFailed');
		}
	}

	/**
	 * Diffing by id, not by array identity: the SDK mutates `Call` objects in
	 * place, so unrelated field changes re-run this watcher with the same
	 * instances. `reconcile` does the diff.
	 */
	function subscribeToOffers() {
		// TECH-DEBT(TD-1): started outside `storeScope`
		watch(
			incomingOffers,
			(offers) => {
				offersStore.reconcile(
					OfferKind.Call,
					offers.map((call) => ({
						id: call.id,
						// a getter, so the card tracks the live call instead of a snapshot
						content: () => toCallOfferContent(call),
						onAccept: () => acceptOffer(call.id),
						onDecline: () => hangup(call.id),
						onBodyClick: () => openOfferWindow(call.id),
						/**
						 * @author Oleksandr Palonnyi
						 * the window carries the same Accept / Decline, so the card would only
						 * cover its content; it returns when the agent leaves the window
						 * [WS-105](https://webitel.atlassian.net/browse/WS-105)
						 */
						isHidden: () => isOnCallWindow(call.id),
					})),
				);
			},
			{
				// TECH-DEBT(TD-2): deep watch over SDK objects
				deep: true,
			},
		);
	}

	/**
	 * Registered before the offers watcher so that, when a feed update brings an
	 * audible call and a new offer at once, the offer already finds the ring muted.
	 * [WS-133](https://webitel.atlassian.net/browse/WS-133)
	 */
	function subscribeToCallInProgress() {
		// TECH-DEBT(TD-1): started outside `storeScope`
		watch(
			isCallInProgress,
			(inProgress) => offersStore.setCallInProgress(inProgress),
			{
				immediate: true,
			},
		);
	}

	/**
	 * `PeerStream` alone is not enough. The SDK fires it only for a call whose
	 * SIP session is already bound, and when the media is up before the call's
	 * `ringing` binds it (an echo test answers that fast) the stream lands on
	 * the call with no event at all. Playing whatever stream a live call carries
	 * covers that path; the event stays, and playback ignores a repeat.
	 */
	function subscribeToRemoteAudio() {
		const callsWithRemoteStream = () =>
			callList.value.filter(
				(call) => !call.hangupAt && call.peerStreams?.length > 0,
			);

		const register = () =>
			watch(
				() => callsWithRemoteStream().map((call) => call.peerStreams.at(-1)),
				() => {
					for (const call of callsWithRemoteStream()) playRemoteAudio(call);
				},
				{
					immediate: true,
				},
			);

		if (storeScope) storeScope.run(register);
		else register();
	}

	function onCallEvent(action: CallActions, changedCall: Call) {
		switch (action) {
			case CallActions.PeerStream:
				playRemoteAudio(changedCall);
				break;
			case CallActions.Hangup:
			case CallActions.Destroy:
				stopRemoteAudio(changedCall.id);
				break;
		}
	}

	/**
	 * Reads the calls and subscribes to their events. Both belong to one
	 * connection, so after a reconnect this runs again, and the calls known
	 * before the drop are settled with the ones the server has now.
	 */
	async function loadCalls({ isReconnect }: { isReconnect: boolean }) {
		const knownCalls = [
			...callList.value,
		];
		await getClient().subscribeCall(onCallEvent, null);
		if (isReconnect) settleCalls(knownCalls);
	}

	/**
	 * Runs after every connect; the watchers start only once, without waiting for
	 * the calls. Rejects when the calls could not be read.
	 */
	function initialize(): Promise<void> {
		const loading = loadCalls({
			isReconnect: isInitialized,
		});
		if (isInitialized) return loading;
		isInitialized = true;

		subscribeToRemoteAudio();

		offersStore.initialize();
		subscribeToCallInProgress();
		subscribeToOffers();

		return loading;
	}

	return {
		callList,
		incomingOffers,
		activeCalls,
		ringingConsultCalls,
		windowedCalls,
		newCallsCount,
		isOutboundCallRequestPending,

		initialize,
		getCallById,
		call,
		answer,
		takeReturnTarget,
		forgetReturnTargetOfUnansweredCall,
		toggleMute,
		toggleHold,
		holdOtherLiveCalls,
		bridgeCalls,
		sendDtmf,
		hangup,
	};
});

async function ensureMicrophoneAllowed(): Promise<boolean> {
	if (await isMicrophoneAllowed()) return true;

	eventBus.$emit('notification', {
		type: 'error',
		text: i18n.global.t(`error.websocket.${DeviceNotAllowPermissionError.id}`),
	});
	return false;
}

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(useCallsStore, import.meta.hot));
}
