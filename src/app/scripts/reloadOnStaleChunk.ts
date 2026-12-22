import { watch } from 'vue';

const RELOADED_AT_KEY = 'stale-chunk-reloaded-at';
const RELOAD_COOLDOWN_MS = 30_000;

/**
 * After a redeploy the open page still asks for the old build's chunks, which
 * are gone: a lazy route or async component then fails with "Failed to fetch
 * dynamically imported module". Vite reports each such failure as
 * `vite:preloadError`; this reloads the page to take the new build.
 *
 * Never over a call, which a reload would drop: it waits for the call to end.
 * A reload that did not help is not repeated within a cooldown, so a chunk
 * missing from the new build too cannot loop.
 */
export function reloadOnStaleChunk({
	isCallInProgress,
}: {
	isCallInProgress: () => boolean;
}): void {
	let isWaitingForCallEnd = false;

	window.addEventListener('vite:preloadError', () => {
		if (wasReloadedRecently()) return;

		if (!isCallInProgress()) {
			reload();
			return;
		}

		if (isWaitingForCallEnd) return;
		isWaitingForCallEnd = true;
		watch(isCallInProgress, (inProgress) => {
			if (!inProgress) reload();
		});
	});
}

function wasReloadedRecently(): boolean {
	const reloadedAt = Number(sessionStorage.getItem(RELOADED_AT_KEY));
	return Date.now() - reloadedAt < RELOAD_COOLDOWN_MS;
}

function reload(): void {
	sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()));
	window.location.reload();
}
