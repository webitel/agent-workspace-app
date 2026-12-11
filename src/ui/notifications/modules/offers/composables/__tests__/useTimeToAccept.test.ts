import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';

import { TimeToAcceptLevel } from '../../enums/TimeToAcceptLevel.enum';
import { useTimeToAccept } from '../useTimeToAccept';

/** `onScopeDispose` needs an owning scope, and it lets us assert timer cleanup. */
function withScope<T>(fn: () => T): [
	T,
	() => void,
] {
	const scope = effectScope();
	const result = scope.run(fn) as T;
	return [
		result,
		() => scope.stop(),
	];
}

const secondsAgo = (seconds: number) => Date.now() - seconds * 1000;

describe('useTimeToAccept', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-12-05T12:00:00Z'));
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	// 30 s is the `team_accept_timeout` of the sample event on WS-16
	it('counts down from the accept timeout', () => {
		const [{ secondsLeft, formatted }, stop] = withScope(() =>
			useTimeToAccept(secondsAgo(8), 30),
		);

		expect(secondsLeft.value).toBe(22);
		expect(formatted.value).toBe('00:22');

		vi.advanceTimersByTime(5000);
		expect(secondsLeft.value).toBe(17);
		expect(formatted.value).toBe('00:17');

		stop();
	});

	it('stops at zero once the deadline has passed', () => {
		const [{ secondsLeft, progress, level }, stop] = withScope(() =>
			useTimeToAccept(secondsAgo(45), 30),
		);

		expect(secondsLeft.value).toBe(0);
		expect(progress.value).toBe(100);
		expect(level.value).toBe(TimeToAcceptLevel.High);
		stop();
	});

	it.each([
		[
			'no offer time',
			undefined,
			30,
		],
		[
			'no timeout',
			Date.now(),
			undefined,
		],
		[
			'a zero timeout',
			Date.now(),
			0,
		],
	])('reports no time to accept with %s', (_, offeredAt, timeoutSec) => {
		const [{ hasTimeToAccept, progress, level }, stop] = withScope(() =>
			useTimeToAccept(offeredAt, timeoutSec),
		);

		expect(hasTimeToAccept.value).toBe(false);
		expect(progress.value).toBeUndefined();
		expect(level.value).toBeUndefined();
		stop();
	});

	// a 100 s timeout makes the passed seconds read as the spec's percentages
	it.each([
		[
			33,
			TimeToAcceptLevel.Low,
		],
		[
			34,
			TimeToAcceptLevel.Medium,
		],
		[
			66,
			TimeToAcceptLevel.Medium,
		],
		[
			67,
			TimeToAcceptLevel.High,
		],
	])('colours %s%% of the timeout passed as %s', (passedSec, expectedLevel) => {
		const [{ progress, level }, stop] = withScope(() =>
			useTimeToAccept(secondsAgo(passedSec), 100),
		);

		expect(progress.value).toBe(passedSec);
		expect(level.value).toBe(expectedLevel);
		stop();
	});

	it('stops ticking when the scope is disposed', () => {
		const [{ secondsLeft }, stop] = withScope(() =>
			useTimeToAccept(Date.now(), 30),
		);

		stop();
		vi.advanceTimersByTime(10_000);

		expect(secondsLeft.value).toBe(30);
	});
});
