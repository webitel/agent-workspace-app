import { convertDuration } from '@webitel/ui-sdk/scripts';
import { computed, type MaybeRefOrGetter, toValue } from 'vue';

import { useElapsedSec } from '../../../../composables/useElapsedSec';
import { TimeToAcceptLevel } from '../enums/TimeToAcceptLevel.enum';

/**
 * The offer's time to accept (AC_14.01.04 for calls, AC_06.01.05 for chats): a
 * countdown from the team's Call or Chat accept timeout to zero, and how much
 * of that timeout has passed.
 *
 * The producer passes the absolute `offeredAt`, not a duration, so the
 * countdown stays correct across re-renders and tab sleep without anyone
 * pushing updates.
 */

export function useTimeToAccept(
	offeredAt: MaybeRefOrGetter<number | undefined>,
	acceptTimeoutSec: MaybeRefOrGetter<number | undefined>,
) {
	const timeoutSec = computed(() => toValue(acceptTimeoutSec) ?? 0);

	/** False without a deadline to count down to — the consumer hides the block. */
	const hasTimeToAccept = computed(
		() => !!toValue(offeredAt) && timeoutSec.value > 0,
	);

	// TECH-DEBT(TD-3): counts from the server's `offeredAt` on the local clock, so
	// a skewed clock shifts the countdown
	const elapsedSec = useElapsedSec(offeredAt);

	const secondsLeft = computed(() =>
		Math.max(0, timeoutSec.value - elapsedSec.value),
	);

	/**
	 * `convertDuration` is what every other live timer in the product uses. No
	 * hours segment: an accept timeout is measured in seconds, and DES-727 shows
	 * the card's timer as `01:22`.
	 */
	const formatted = computed(() =>
		convertDuration(secondsLeft.value, {
			alwaysShowHours: false,
		}),
	);

	/**
	 * Whole percent of the timeout already passed, the line's fill. The spec's
	 * bands are whole numbers (33 is green, 34 is yellow), hence the floor.
	 */
	const progress = computed(() => {
		if (!hasTimeToAccept.value) return undefined;
		return Math.floor(Math.min(1, elapsedSec.value / timeoutSec.value) * 100);
	});

	const level = computed<TimeToAcceptLevel | undefined>(() => {
		if (progress.value === undefined) return undefined;
		if (progress.value <= 33) return TimeToAcceptLevel.Low;
		if (progress.value <= 66) return TimeToAcceptLevel.Medium;
		return TimeToAcceptLevel.High;
	});

	return {
		hasTimeToAccept,
		secondsLeft,
		formatted,
		progress,
		level,
	};
}
