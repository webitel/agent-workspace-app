<template>
    <div class="the-chat-previews-list">
        <header class="the-chat-previews-list__toolbar">
            <chat-previews-tabs />
            <!-- offered once the listed chats' unread counts are there -->
            <chat-unread-filter v-if="chatPreviewsStore.hasUnreadData" />
        </header>
        <chat-previews-search class="the-chat-previews-list__search" />
        <ul>
            <li
                v-for="chat in chatPreviewsListStore.currentTasks"
                :key="chat.id"
            >
                <chat-preview :task="(chat as Task)" />
                <wt-divider />
            </li>
        </ul>
    </div>
</template>

<script
    setup
    lang="ts"
>
import { WtDivider } from '@webitel/ui-sdk/components';
import { type Task } from 'webitel-sdk';
import ChatPreviewsSearch from '../../../../../features/chats/modules/chat-previews-list/components/chat-previews-search/chat-previews-search.vue';
import ChatPreviewsTabs from '../../../../../features/chats/modules/chat-previews-list/components/chat-previews-tabs/chat-previews-tabs.vue';
import ChatUnreadFilter from '../../../../../features/chats/modules/chat-previews-list/components/chat-unread-filter/chat-unread-filter.vue';
import ChatPreview from '../../../../../features/chats/modules/chat-previews-list/modules/previews/components/chat-preview/chat-preview.vue';
import { useChatPreviewsStore } from '../../../../../features/chats/modules/chat-previews-list/modules/previews/store/chat-previews';
import { useChatPreviewsListStore } from '../../../../../features/chats/modules/chat-previews-list/store/chat-previews-list';

const chatPreviewsListStore = useChatPreviewsListStore();
const chatPreviewsStore = useChatPreviewsStore();
</script>

<style scoped>
.the-chat-previews-list {
    display: flex;
    flex-direction: column;
    gap: var(--wt-ws-chat-queue-pannel-sizes-root-gap);
    overflow-y: auto;
}

.the-chat-previews-list__toolbar {
    display: flex;
    gap: var(--wt-ws-chat-queue-pannel-sizes-control-panel-gap);
    align-items: center;
    justify-content: space-between;
    padding-left: var(--wt-ws-chat-queue-pannel-sizes-control-panel-padding-x);
}

.the-chat-previews-list__search {
    padding: 0 var(--spacing-xs);
}
</style>
