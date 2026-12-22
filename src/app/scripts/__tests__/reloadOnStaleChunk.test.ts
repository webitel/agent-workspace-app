import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';

import { reloadOnStaleChunk } from '../reloadOnStaleChunk';

const firePreloadError = () => {
	window.dispatchEvent(
		new Event('vite:preloadError', {
			cancelable: true,
		}),
	);
};

describe('reloadOnStaleChunk', () => {
	const reload = vi.fn();
	const originalLocation = window.location;
	let addEventListener: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		vi.useFakeTimers();
		Object.defineProperty(window, 'location', {
			configurable: true,
			value: {
				...originalLocation,
				reload,
			},
		});
		addEventListener = vi.spyOn(window, 'addEventListener');
	});

	afterEach(() => {
		// each test installs its own listener; keep them from piling up
		addEventListener.mock.calls.forEach(([type, listener]) => {
			window.removeEventListener(type, listener);
		});
		vi.restoreAllMocks();
		vi.useRealTimers();
		reload.mockReset();
		sessionStorage.clear();
		Object.defineProperty(window, 'location', {
			configurable: true,
			value: originalLocation,
		});
	});

	it('reloads when a chunk fails and no call is in progress', () => {
		reloadOnStaleChunk({
			isCallInProgress: () => false,
		});

		firePreloadError();

		expect(reload).toHaveBeenCalledTimes(1);
	});

	it('waits for the call to end, then reloads once', async () => {
		const isCallInProgress = ref(true);
		reloadOnStaleChunk({
			isCallInProgress: () => isCallInProgress.value,
		});

		firePreloadError();
		firePreloadError();
		await nextTick();
		expect(reload).not.toHaveBeenCalled();

		isCallInProgress.value = false;
		await nextTick();

		expect(reload).toHaveBeenCalledTimes(1);
	});

	it('does not reload again within the cooldown, so a missing chunk cannot loop', () => {
		reloadOnStaleChunk({
			isCallInProgress: () => false,
		});

		firePreloadError();
		vi.advanceTimersByTime(10_000);
		firePreloadError();
		expect(reload).toHaveBeenCalledTimes(1);

		vi.advanceTimersByTime(30_000);
		firePreloadError();
		expect(reload).toHaveBeenCalledTimes(2);
	});
});
