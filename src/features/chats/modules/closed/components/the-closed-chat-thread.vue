<template>
	<section class="the-closed-chat-thread">
		<!-- KNOWN-ISSUE(KI-25, WS-45): only the agent's own periods, unmarked -->
		<!-- read-only: the agent has left, so there is nothing to send or mark read -->
		<chat-thread
			v-if="thread"
			:thread="thread"
			:messages="messages"
			:self-member-id="selfMemberId"
			:time-zone="timeZone"
			:mode="ChatThreadMode.Readonly"
			:has-more="hasMore"
			@load-more="closedChat.loadMore"
		/>
	</section>
</template>

<script
	setup
	lang="ts"
>
import { getUserTimeZone } from '@webitel/api-services/utils';
import { toChatMessage } from '@webitel/chat-web-sdk';
import { ChatThread, ChatThreadMode } from '@webitel/ui-chats/v2';
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { useUserinfoStore } from '../../../../userinfo/stores/userinfoStore';
import { findSelfMemberId } from '../../../scripts/findSelfMemberId';
import { useChatAccountStore } from '../../../store/chat-account';
import { useClosedChatStore } from '../store/closed-chat';

const route = useRoute();
const threadId = computed(() => route.params.threadId as string);
const accountStore = useChatAccountStore();
const userinfoStore = useUserinfoStore();

// Resolve reactively so the window rebinds when threadId changes; a destructured
// storeToRefs would stay pinned to the first chat's store.
const closedChat = computed(() => useClosedChatStore(threadId.value));
const thread = computed(() => closedChat.value.thread);
// the history renders chat-web-sdk's one message shape; a left thread has no
// timeline, so its pages are converted here
const messages = computed(() =>
	closedChat.value.messages.map((message) =>
		toChatMessage(message, {
			threadId: threadId.value,
		}),
	),
);
const hasMore = computed(() => closedChat.value.hasMore);
// [Claude] the user's setting, as everywhere else; ui-chats falls back to the browser's zone
const timeZone = getUserTimeZone();
// the agent's own messages are still told from the client's after they left
const selfMemberId = computed(() =>
	findSelfMemberId({
		thread: thread.value,
		account: accountStore.account,
		webitelUserId: userinfoStore.userId,
	}),
);
</script>

<style scoped>
.the-closed-chat-thread {
	flex: 1;
	display: flex;
	flex-direction: column;
	width: 100%;
	min-height: 0;
}

.chat-thread {
	flex: 1;
	min-height: 0;
}
</style>
