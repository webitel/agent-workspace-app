<template>
    <router-view />
</template>

<script
    setup
    lang="ts"
>
import { watchEffect } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useChatsStore } from '../../../../../features/chats/store/chats';

const route = useRoute();
const router = useRouter();
const chatsStore = useChatsStore();

// TECH-DEBT(TD-8): a deep link lands on the chat list
// A chat window only exists for a chat opened this session. Redirect a stale URL
// (e.g. after refresh, when openChats is empty) back to the list instead of
// rendering a window for a chat with no preview.
watchEffect(() => {
	const threadId = route.params.threadId as string;
	if (threadId && !chatsStore.isOpen(threadId)) router.replace('/chats');
});
</script>
