<template>
    <div
        class="client-identity-block"
        :class="[
            `client-identity-block--${size}`,
            { 'client-identity-block--loading': isLoading },
        ]"
    >
        <div class="client-identity-block__avatar">
            <!-- the padding leaves room for the ring -->
            <padded-avatar
                v-if="size === ComponentSize.SM"
                :username="name"
                :size="size"
            />
            <wt-avatar
                v-else
                :username="name"
                :size="size"
            />
            <!-- interaction timer ring: laid out here, drawn by its own story -->
            <slot name="ring" />
        </div>
        <div class="client-identity-block__info">
            <div class="client-identity-block__name-row">
                <p
                    class="client-identity-block__name"
                    :class="size === ComponentSize.LG ? 'ws-typo-body-1-bold' : 'ws-typo-body-2-bold'"
                >
                    {{ name || t('ui.reusable.unknownContact') }}
                </p>
                <!-- identification can match several contacts; this is the remainder -->
                <wt-chip
                    v-if="additionalContacts"
                    :color="ChipColor.MAIN"
                >
                    +{{ additionalContacts }}
                </wt-chip>
                <!-- row extras that sit at the end of the name, e.g. time -->
                <div
                    v-if="$slots.aside"
                    class="client-identity-block__aside"
                >
                    <slot name="aside" />
                </div>
            </div>
            <p
                v-if="identifier"
                class="client-identity-block__identifier"
                :class="size === ComponentSize.LG ? 'ws-typo-body-1' : 'ws-typo-caption'"
            >
                {{ identifier }}
            </p>
            <p
                v-if="channel"
                class="client-identity-block__channel ws-typo-caption"
                :title="channel.value"
            >
                <wt-icon
                    v-if="channel.icon"
                    :icon="channel.icon"
                    :size="ComponentSize.XS"
                />
                <span class="client-identity-block__channel-label">
                    {{ channel.label }}:
                </span>
                {{ channel.value }}
            </p>
        </div>
        <wt-loader
            v-if="isLoading"
            class="client-identity-block__loader"
            :size="ComponentSize.SM"
        />
    </div>
</template>

<script
    setup
    lang="ts"
>
import { WtAvatar, WtChip, WtIcon, WtLoader } from '@webitel/ui-sdk/components';
import { ChipColor, ComponentSize } from '@webitel/ui-sdk/enums';
import { useI18n } from 'vue-i18n';

import PaddedAvatar from '../padded-avatar/padded-avatar.vue';
import type { ClientIdentityChannel } from './types/ClientIdentityBlock.types';

/**
 * Who the client is, for any interaction: the Figma "Client Identity Block".
 * `lg` is the centred card layout (offer card, call dock), `sm` the compact row
 * used in lists. Channel-neutral: `identifier` is a masked phone number for
 * calls and a username for chats, and `channel` names the chat gateway.
 */
defineProps<{
	size: typeof ComponentSize.SM | typeof ComponentSize.LG;
	/** Absent renders "Unknown contact". */
	name?: string;
	/** The client is not known yet: a loader covers the block. */
	isLoading?: boolean;
	additionalContacts?: number;
	identifier?: string;
	channel?: ClientIdentityChannel;
}>();

const { t } = useI18n();
</script>

<style scoped>
.client-identity-block {
    position: relative;
    display: flex;
    gap: var(--spacing-xs);
    min-width: 0;
}

.client-identity-block--lg {
    flex-direction: column;
    align-items: center;
    width: 100%;
}

.client-identity-block--sm {
    align-items: center;
}

/* hidden, not removed: the content keeps the height, so nothing moves when the
   loader goes */
.client-identity-block--loading {
    visibility: hidden;
}

.client-identity-block__loader {
    position: absolute;
    inset: 0;
    margin: auto;
    visibility: visible;
}

.client-identity-block--sm .client-identity-block__info {
    flex: 1;
}

.client-identity-block__avatar {
    position: relative;
    flex: none;
}

.client-identity-block__info {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2xs, 4px);
    min-width: 0;
}

.client-identity-block--lg .client-identity-block__info {
    align-items: center;
    max-width: 100%;
}

.client-identity-block__name-row {
    display: flex;
    gap: var(--spacing-xs);
    align-items: center;
    max-width: 100%;
}

.client-identity-block--lg .client-identity-block__name-row {
    justify-content: center;
}

.client-identity-block--sm .client-identity-block__name-row {
    width: 100%;
}

.client-identity-block__aside {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: var(--wt-ws-client-identity-block-sizes-root-gap-y);
    align-items: flex-end;
    margin-left: auto;
}

.client-identity-block__name,
.client-identity-block__identifier,
.client-identity-block__channel {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}

.client-identity-block__channel {
    display: flex;
    gap: var(--spacing-2xs, 4px);
    align-items: center;
    max-width: 100%;
}

.client-identity-block__channel-label {
    font-weight: 500;
}
</style>
