import { onActivated, onDeactivated, onMounted, onUnmounted } from 'vue';

import type { HotkeyAction } from '../enums/HotkeyAction.enum';
import { getHotkeyAction } from '../scripts/getHotkeyAction';

type HotkeyHandler = (event: KeyboardEvent) => void;

interface HotkeySubscription {
	handler: HotkeyHandler;
	isFallback: boolean;
}

interface UseHotkeyOptions {
	/**
	 * Fires only while no regular subscriber of the action is on screen. For a
	 * component that is always mounted and stands in when nothing more specific
	 * is open: the task dock's live call, the oldest Offer card.
	 */
	fallback?: boolean;
}

/** Each action's subscribers on screen, the latest last. */
const subscriptions = new Map<HotkeyAction, HotkeySubscription[]>();
let isListening = false;

/**
 * The one subscriber a hotkey goes to: the latest regular one, otherwise the
 * latest fallback. Fallbacks are kept apart rather than left to mount order:
 * routes mount before the task dock, so on a page load straight into a chat or
 * a call window the always-mounted dock would come out on top
 */
function findSubscription(
	action: HotkeyAction,
): HotkeySubscription | undefined {
	const actionSubscriptions = subscriptions.get(action) ?? [];

	return (
		actionSubscriptions.findLast(({ isFallback }) => !isFallback) ??
		actionSubscriptions.findLast(({ isFallback }) => isFallback)
	);
}

function handleKeydown(event: KeyboardEvent) {
	const action = getHotkeyAction(event);
	if (!action) return;

	const subscription = findSubscription(action);
	// nobody on screen takes it: the key stays the browser's
	if (!subscription) return;

	event.preventDefault();
	subscription.handler(event);
}

/** Listens from the first subscription on, for the page's lifetime. */
function listen() {
	if (isListening) return;
	// capture: a hotkey works whatever has focus, even a field that stops its keys
	window.addEventListener('keydown', handleKeydown, {
		capture: true,
	});
	isListening = true;
}

/**
 * @author Polina Sukhorukova
 * Subscribes the calling component to a hotkey for as long as it is on screen,
 * the one way to take a hotkey, so a search for `useHotkey(` finds them all
 * (the design note of WTEL-1822). A hotkey goes to one subscriber, never to all
 * of them: the one shown most recently, so the window the agent opened wins
 * over what was there before, and a fallback only when no regular subscriber
 * is on screen. A component kept alive and hidden is not on screen: it
 * unsubscribes on deactivation and comes back on top when shown again, which
 * cc-workspaces missed, leaving its cached windows to answer
 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
 */
export function useHotkey(
	action: HotkeyAction,
	handler: HotkeyHandler,
	{ fallback = false }: UseHotkeyOptions = {},
) {
	const subscription: HotkeySubscription = {
		handler,
		isFallback: fallback,
	};

	function unsubscribe() {
		const actionSubscriptions = subscriptions.get(action);
		const index = actionSubscriptions?.indexOf(subscription) ?? -1;
		if (index !== -1) actionSubscriptions?.splice(index, 1);
	}

	function subscribe() {
		// onActivated also runs right after onMounted: move to the top, never twice
		unsubscribe();
		const actionSubscriptions = subscriptions.get(action) ?? [];
		actionSubscriptions.push(subscription);
		subscriptions.set(action, actionSubscriptions);
		listen();
	}

	onMounted(subscribe);
	onActivated(subscribe);
	onDeactivated(unsubscribe);
	onUnmounted(unsubscribe);
}
