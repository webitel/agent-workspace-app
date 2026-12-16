<template>
    <div class="the-chat-previews-list">
        <header class="the-chat-previews-list__toolbar">
            <chat-list-tabs />
            <!-- offered once the listed chats' unread counts are there -->
            <chat-unread-filter v-if="chatPreviewsStore.hasUnreadData" />
        </header>
        <chat-list-search class="the-chat-previews-list__search" />
        <ul>
            <li
                v-for="chat in chatListStore.currentTasks"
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
import ChatListSearch from '../../../../../features/chats/modules/previews/components/chat-list-search/chat-list-search.vue';
import ChatListTabs from '../../../../../features/chats/modules/previews/components/chat-list-tabs/chat-list-tabs.vue';
import ChatPreview from '../../../../../features/chats/modules/previews/components/chat-preview/chat-preview.vue';
import ChatUnreadFilter from '../../../../../features/chats/modules/previews/components/chat-unread-filter/chat-unread-filter.vue';
import { useChatListStore } from '../../../../../features/chats/modules/previews/store/chat-list';
import { useChatPreviewsStore } from '../../../../../features/chats/modules/previews/store/chat-previews';

const chatListStore = useChatListStore();
const chatPreviewsStore = useChatPreviewsStore();
</script>

<style scoped>
.the-chat-previews-list {
    overflow-y: auto;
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
