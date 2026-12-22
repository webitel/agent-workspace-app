<template>
    <div class="the-chat-previews-list">
        <header class="the-chat-previews-list__toolbar">
            <chat-previews-tabs />
            <!-- offered once the listed chats' unread counts are there -->
            <chat-unread-filter v-if="chatPreviewsStore.hasUnreadData" />
        </header>
        <chat-list-search class="the-chat-previews-list__search" />
        <chat-list-items />
    </div>
</template>

<script
    setup
    lang="ts"
>
import ChatListItems from '../../../../../features/chats/modules/previews/components/chat-list-items/chat-list-items.vue';
import ChatListSearch from '../../../../../features/chats/modules/previews/components/chat-list-search/chat-list-search.vue';
import ChatListTabs from '../../../../../features/chats/modules/previews/components/chat-list-tabs/chat-list-tabs.vue';
import ChatUnreadFilter from '../../../../../features/chats/modules/previews/components/chat-unread-filter/chat-unread-filter.vue';
import { useChatActiveStore } from '../../../../../features/chats/modules/previews/store/chat-active';

const chatActiveStore = useChatActiveStore();
</script>

<style scoped>
.the-chat-previews-list {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
}

.the-chat-previews-list__toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--spacing-xs);
}

.the-chat-previews-list__search {
    padding: 0 var(--spacing-xs);
}
</style>
