<template>
    <!-- hidden outright when the producer has no accept deadline -->
    <div
        v-if="hasTimeToAccept"
        class="offer-time-to-accept"
    >
        <div class="offer-time-to-accept__row">
            <span class="ws-typo-body-1-bold">{{ t('ui.notifications.offer.timeToAccept') }}</span>
            <span class="ws-typo-body-1">{{ formatted }}</span>
        </div>
        <div class="offer-time-to-accept__track">
            <span
                class="offer-time-to-accept__fill"
                :class="`offer-time-to-accept__fill--${level}`"
                :style="{ width: `${progress}%` }"
            />
        </div>
    </div>
</template>

<script
    setup
    lang="ts"
>
import { useI18n } from 'vue-i18n';

import { useTimeToAccept } from '../../composables/useTimeToAccept';

/**
 * How long the agent has left to accept the offer, and how much of the team's
 * Call or Chat accept timeout has passed (AC_14.01.04, AC_06.01.05). Both specs
 * draw one line that fills as the deadline nears, so the fill follows the
 * passed share and its width change is animated.
 */
const { offeredAt, acceptTimeoutSec } = defineProps<{
	offeredAt?: number;
	acceptTimeoutSec?: number;
}>();

// KNOWN-ISSUE(KI-70, WS-224): the label reads "Waiting time" over a countdown
const { t } = useI18n();

const { hasTimeToAccept, formatted, progress, level } = useTimeToAccept(
	() => offeredAt,
	() => acceptTimeoutSec,
);
</script>

<style scoped>
.offer-time-to-accept {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2xs, 4px);
    width: 100%;
}

.offer-time-to-accept__row {
    display: flex;
    justify-content: space-between;
    padding: 0 var(--spacing-2xs, 4px);
}

.offer-time-to-accept__track {
    width: 100%;
    height: 2px;
    background-color: var(--secondary-color, #d1d5e0);
}

/* the clock ticks once a second, so a one-second linear width change reads as a smooth line */
.offer-time-to-accept__fill {
    display: block;
    height: 100%;
    transition:
        width 1s linear,
        background-color 0.3s ease;
}

.offer-time-to-accept__fill--low {
    background-color: var(--success-color);
}

.offer-time-to-accept__fill--medium {
    background-color: var(--warning-color);
}

.offer-time-to-accept__fill--high {
    background-color: var(--error-color);
}
</style>
