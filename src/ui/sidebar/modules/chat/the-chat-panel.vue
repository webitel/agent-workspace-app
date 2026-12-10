<template>
	<div class="chat-panel">
		<chat-info-panel :content="content" />
	</div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { Task } from 'webitel-sdk';

import ChatInfoPanel from '../../../../features/chats/modules/info/components/chat-info-panel.vue';
import { toChatInfoPanelContent } from '../../../../features/chats/modules/info/scripts/toChatInfoPanelContent';
import { useChatSessionStore } from '../../../../features/chats/store/chat-session';

// The chat open on the page, by its task; the sidebar shows this panel only
// while the chat has one.
const props = defineProps<{
	task: Task;
	threadId: string;
}>();

// A chat with a task has a session (ADR-0007), its window's included; its
// thread is the full one, read over REST once the session has loaded it.
const thread = computed(() => useChatSessionStore(props.threadId).thread);

const content = computed(() =>
	toChatInfoPanelContent({
		task: props.task,
		thread: thread.value,
	}),
);
</script>

<style scoped>
.chat-panel {
	display: flex;
	flex-direction: column;
	gap: var(--spacing-xs);
}
</style>
