<template>
    <div class="the-chat-previews-list">
        <header class="the-chat-previews-list__toolbar">
            <chat-previews-tabs />
            <!-- offered once the listed chats' unread counts are there -->
            <chat-unread-filter v-if="chatPreviewsStore.hasUnreadData" />
        </header>
        <chat-previews-search class="the-chat-previews-list__search" />
        <chat-previews-items />
    </div>
</template>

<script
    setup
    lang="ts"
>
import ChatPreviewsItems from '../../../../../features/chats/modules/chat-previews-list/components/chat-previews-items/chat-previews-items.vue';
import ChatPreviewsSearch from '../../../../../features/chats/modules/chat-previews-list/components/chat-previews-search/chat-previews-search.vue';
import ChatPreviewsTabs from '../../../../../features/chats/modules/chat-previews-list/components/chat-previews-tabs/chat-previews-tabs.vue';
import ChatUnreadFilter from '../../../../../features/chats/modules/chat-previews-list/components/chat-unread-filter/chat-unread-filter.vue';
import { useChatPreviewsStore } from '../../../../../features/chats/modules/chat-previews-list/modules/previews/store/chat-previews';

const chatPreviewsStore = useChatPreviewsStore();
</script>

<style scoped>
.the-chat-previews-list {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--wt-ws-chat-queue-pannel-sizes-root-gap);
    min-height: 0;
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
