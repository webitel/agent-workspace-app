<template>
    <button
        type="button"
        class="chat-preview"
        :class="{ 'chat-preview--selected': isSelected }"
        :aria-current="isSelected || undefined"
        @click="openChat(threadId)"
    >
        <client-identity-block
            :size="ComponentSize.SM"
            :name="preview.name"
            :is-loading="previewsStore.isLoading(threadId)"
        >
            <template #aside>
                <time
                    v-if="time"
                    class="chat-preview__time ws-typo-body-1"
                >
                    {{ time }}
                </time>
                <!-- the messages the agent has not seen (AC_02.03.03) -->
                <wt-badge
                    v-if="unreadCount > 0"
                    :value="unreadCount"
                    :color="BadgeColor.SUCCESS"
                    :size="ComponentSize.MD"
                />
            </template>
        </client-identity-block>
        <chat-preview-body
            v-if="preview.lastMessage?.body"
            :text="preview.lastMessage.body"
            :sender="preview.lastMessage.sender"
            :name="preview.name"
            :is-unread="previewsStore.isUnread(threadId)"
        />
        <chat-preview-footer
            v-if="preview.queueName"
            :queue-name="preview.queueName"
        />
    </button>
</template>

<script setup lang="ts">
import { WtBadge } from '@webitel/ui-sdk/components';
import { BadgeColor, ComponentSize } from '@webitel/ui-sdk/enums';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import ClientIdentityBlock from '../../../../../../../../ui/components/client-identity-block/client-identity-block.vue';
import { useChatAccountStore } from '../../../../../../store/chat-account';
import { useChatsStore } from '../../../../../../store/chats';
import { formatPreviewTime } from '../../scripts/formatPreviewTime';
import { toChatPreview } from '../../scripts/toChatPreview';
import { useChatPreviewsStore } from '../../store/chat-previews';
import ChatPreviewBody from './preview-body/chat-preview-body.vue';
import ChatPreviewFooter from './preview-footer/chat-preview-footer.vue';

const props = defineProps<{
	threadId: string;
}>();

const chatsStore = useChatsStore();
const previewsStore = useChatPreviewsStore();
const accountStore = useChatAccountStore();
const { locale } = useI18n();

// KNOWN-ISSUE(KI-34): the preview has no username or phone of the client
const preview = computed(() =>
	toChatPreview({
		header: previewsStore.header(props.threadId),
		lastMessage: previewsStore.lastMessage(props.threadId),
		account: accountStore.account,
	}),
);

const unreadCount = computed(
	() => previewsStore.unreadCount(props.threadId) ?? 0,
);

const time = computed(() => {
	const at = preview.value.lastMessage?.at;
	return at === undefined
		? undefined
		: formatPreviewTime(at, {
				locale: locale.value,
			});
});

// the chat open in the central panel (AC_02.03.04)
const isSelected = computed(() => chatsStore.mainChat?.id === props.threadId);

// openChat is an action — safe to destructure (stays bound, unlike state/getters)
const { openChat } = chatsStore;
</script>

<style scoped>
.chat-preview {
    display: flex;
    flex-direction: column;
    gap: var(--wt-ws-chat-card-sizes-root-gap);
    width: 100%;
    padding: var(--wt-ws-chat-card-sizes-root-padding-y) var(--wt-ws-chat-card-sizes-root-padding-x);
    border: none;
    border-radius: var(--wt-ws-chat-card-sizes-root-border-radius);
    background: var(--wt-ws-chat-card-colors-active-background);
    font: inherit;
    color: inherit;
    text-align: inherit;
    cursor: pointer;
}

.chat-preview:hover {
    background: var(--wt-ws-chat-card-colors-active-hover-background);
}

.chat-preview--selected,
.chat-preview--selected:hover {
    background: var(--wt-ws-chat-card-colors-active-active-background);
}

.chat-preview__time {
    white-space: nowrap;
}
</style>
