<template>
    <router-view />
</template>

<script
    setup
    lang="ts"
>
import { watchEffect } from 'vue';
import { useRoute } from 'vue-router';

import { useChatsStore } from '../../../../../features/chats/store/chats';

const route = useRoute();
const chatsStore = useChatsStore();

// a deep link or a refresh opens the chat from the URL; the task feed then
// decides whether its window is an active or a Closed chat (ADR-0010)
watchEffect(() => {
	const threadId = route.params.threadId as string;
	if (threadId && !chatsStore.isOpen(threadId)) chatsStore.openChat(threadId);
});
</script>
