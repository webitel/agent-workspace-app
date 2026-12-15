<template>
    <div
        v-if="store.visibleOffers.length"
        class="the-offers"
    >
        <offer-card
            v-for="offer in store.visibleOffers"
            :key="offer.id"
            :content="toValue(offer.content)"
            :clickable="!!offer.onBodyClick"
            :pending="store.pendingAction(offer.id)"
            @accept="store.accept(offer.id)"
            @decline="store.decline(offer.id)"
            @body-click="store.openBody(offer.id)"
        />
    </div>
</template>

<script
    setup
    lang="ts"
>
import { toValue } from 'vue';

import { useHotkey } from '../../../../hotkeys/composables/useHotkey';
import { HotkeyAction } from '../../../../hotkeys/enums/HotkeyAction.enum';
import { useOffersStore } from '../store/offers';
import OfferCard from './offer-card/offer-card.vue';

const store = useOffersStore();

/**
 * @author Polina Sukhorukova
 * With no offer's window open, Alt+A accepts the oldest card in the corner, the
 * one that has waited longest. A fallback: an open offer's window takes it first,
 * and its card is not among these while it is open
 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
 */
useHotkey(
	HotkeyAction.Accept,
	() => {
		const [oldest] = store.visibleOffers;
		if (oldest) store.accept(oldest.id);
	},
	{
		fallback: true,
	},
);
</script>

<style scoped>
/* top-right corner per AC_06.01.01 — placement owned by `the-notifications-layer` */
.the-offers {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-sm);
}
</style>
