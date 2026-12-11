<template>
    <wt-chip
        class="offer-kind-chip"
        :color="ChipColor.INFO"
    >
        <span class="offer-kind-chip__content ws-typo-body-1-bold">
            <wt-icon
                icon="ws-bell-filled"
                :size="ComponentSize.SM"
            />
            {{ t(`ui.notifications.offer.title.${kind}`) }}
        </span>
    </wt-chip>
</template>

<script
    setup
    lang="ts"
>
import { WtChip } from '@webitel/ui-sdk/components';
import { ChipColor, ComponentSize } from '@webitel/ui-sdk/enums';
import { useI18n } from 'vue-i18n';

import type { OfferKind } from '../../types/Offer.types';

/** The card's header: what is being offered, per DES-727. */
defineProps<{
	kind: OfferKind;
}>();

const { t } = useI18n();
</script>

<style scoped>
.offer-kind-chip__content {
    display: flex;
    gap: var(--spacing-xs);
    align-items: center;
}
</style>
