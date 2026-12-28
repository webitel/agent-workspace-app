<template>
    <section class="the-chats-workspace">
        <wt-layout :default-width="320" resizable>
            <the-chat-previews-list />
        </wt-layout>
        <wt-layout>
            <router-view />
        </wt-layout>
    </section>
</template>

<script
    setup
    lang="ts"
>
import { WtLayout } from '@webitel/ui-sdk/components';
import { watchEffect } from 'vue';
import { useRoute } from 'vue-router';

import { useChatsStore } from '../../../../../features/chats/store/chats';
import TheChatPreviewsList from './the-chat-previews-list.vue';

const route = useRoute();
const chatsStore = useChatsStore();

// a deep link or a refresh opens the chat from the URL; the task feed then
// decides whether its window is an active or a Closed chat (ADR-0010)
watchEffect(() => {
	const threadId = route.params.threadId as string;
	if (threadId && !chatsStore.isOpen(threadId)) chatsStore.openChat(threadId);
});
</script>

<style scoped>
.the-chats-workspace {
    display: flex;
    gap: var(--wt-page-body-gap);
    min-height: 0;
}

.the-chat-previews-list {
    overflow-y: auto;
}
</style>