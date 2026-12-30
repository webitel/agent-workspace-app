<template>
    <div class="offer-actions">
        <!-- icon-only per the design, so each action needs an accessible name -->
        <!-- global wt-button on purpose: an imported one looks icons up in a
             repository the app's ws-* sprite never reaches and prints the name -->
        <wt-button
            wide
            :size="ComponentSize.SM"
            color="success"
            :icon="acceptIcon"
            :loading="pending === 'accept'"
            :disabled="!!pending"
            :aria-label="t('ui.notifications.offer.accept')"
            @click="emit('accept')"
        />
        <wt-button
            wide
            :size="ComponentSize.SM"
            color="error"
            :icon="declineIcon"
            :loading="pending === 'decline'"
            :disabled="!!pending"
            :aria-label="t('ui.notifications.offer.decline')"
            @click="emit('decline')"
        />
    </div>
</template>

<script
    setup
    lang="ts"
>
import { ComponentSize } from '@webitel/ui-sdk/enums';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { type OfferAction, OfferKind } from '../../types/Offer.types';

/**
 * Accept and decline. `pending` locks both buttons while the store awaits the
 * producer, which is what keeps the SDK from being asked twice.
 */
const { kind, pending } = defineProps<{
	kind: OfferKind;
	pending?: OfferAction;
}>();

const emit = defineEmits<{
	accept: [];
	decline: [];
}>();

const { t } = useI18n();

const isChat = computed(() => kind === OfferKind.Chat);

const acceptIcon = computed(() =>
	isChat.value ? 'ws-chat-filled' : 'call-ringing--filled',
);
const declineIcon = computed(() =>
	isChat.value ? 'ws-end-chat-filled' : 'call-end--filled',
);
</script>

<style scoped>
.offer-actions {
    display: flex;
    gap: var(--wt-ws-incoming-interaction-preview-sizes-root-gap);
    width: 100%;
}

.offer-actions .wt-button {
    flex: 1 0 0;
}
</style>
