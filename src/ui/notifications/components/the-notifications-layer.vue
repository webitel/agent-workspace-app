<template>
    <div class="the-notifications-layer">
        <!-- most urgent first: an offer has a deadline, a toast does not -->
        <the-offers />
        <wt-notifications-bar />
    </div>
</template>

<script
    setup
    lang="ts"
>
import { WtNotificationsBar } from '@webitel/ui-sdk/components';

import TheOffers from '../modules/offers/components/the-offers.vue';
</script>

<style scoped>
/* KNOWN-ISSUE(KI-10, WTEL-10464): app-local until ui-sdk ships a primitive that
 * stacks offers with toasts */
/*
 * One stacking context for everything that appears in the corner, so the
 * surfaces stack instead of each fixing itself to the viewport and overlapping.
 *
 * Anchored to the page body (`wt-page__body` is `position: relative`), not to
 * the viewport: the body starts right below the app header, so the corner sits
 * under the header and flush with the screen edge, as in DES-727. The header's
 * height follows its content, so a fixed `top` would drift from it.
 */
.the-notifications-layer {
    position: absolute;
    top: 0;
    right: 0;
    z-index: 1100;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: var(--spacing-sm);
    /* the layer spans the corner; only its children should catch clicks */
    pointer-events: none;
}

.the-notifications-layer > * {
    pointer-events: auto;
}

/*
 * PrimeVue's Toast pins itself to the viewport corner (`position: fixed` with
 * its own top/right). Inside this layer it has to flow like any other child, or
 * it ignores the stack and lands back on top of the offers.
 */
.the-notifications-layer :deep(.p-toast) {
    position: static;
    width: auto;
}
</style>
