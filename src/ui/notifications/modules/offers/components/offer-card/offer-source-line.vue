<template>
    <p
        class="offer-source-line ws-typo-body-1"
        :title="source.value"
    >
        <!-- global wt-icon on purpose: an imported one misses the app's icons -->
        <wt-icon
            v-if="source.icon"
            :icon="source.icon"
            :size="ComponentSize.SM"
        />
        <span class="offer-source-line__label">
            {{ source.label }}:
        </span>
        <span class="offer-source-line__value">{{ source.value }}</span>
    </p>
</template>

<script
    setup
    lang="ts"
>
import { ComponentSize } from '@webitel/ui-sdk/enums';

import type { OfferSource } from '../../types/Offer.types';

/**
 * `${label}: ${value}` — the chat's gateway, the queue and each variable are the
 * same line, with or without an icon, so all of them render through this.
 */
defineProps<{
	source: OfferSource;
}>();
</script>

<style scoped>
.offer-source-line {
    display: flex;
    gap: var(--spacing-2xs, 4px);
    align-items: center;
    min-width: 0;
}

/* a flex container does not ellipsise its own text, so the value carries it */
.offer-source-line__value {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}

.offer-source-line__label {
    /* only the value gives way to a long name; the label keeps its size */
    flex-shrink: 0;
    font-weight: 500;
}

.offer-source-line .wt-icon {
    flex-shrink: 0;
}
</style>
