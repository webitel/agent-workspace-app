<template>
	<section class="the-chat-thread">
		<chat-thread
			v-if="thread"
			:thread="thread"
			:messages="messages"
			:read-states="readStates"
			:self-member-id="selfMemberId"
			:mode="props.mode"
			:has-more="hasMore"
			:actions="chatActions"
			@load-more="chatSession.loadMore"
			@send="chatSession.sendText"
			@attach="chatSession.sendFiles"
			@seen="handleSeen"
		>
			<template
				v-if="isSnoozeOffered"
				#history-end
			>
				<chat-snooze-button :thread-id="threadId" />
			</template>
		</chat-thread>
	</section>
</template>

<script
	setup
	lang="ts"
>
import {
	ChatComposerAction,
	ChatThread,
	ChatThreadMode,
} from '@webitel/ui-chats/v2';
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import ChatSnoozeButton from '../../../../../features/chats/components/chat-snooze-button/chat-snooze-button.vue';
import { useChatSnoozedStore } from '../../../../../features/chats/modules/previews/store/chat-snoozed';
import { useChatSessionStore } from '../../../../../features/chats/store/chat-session';

const props = withDefaults(
	defineProps<{
		/** decided by the chat window, which knows the task behind the chat */
		mode?: ChatThreadMode;
	}>(),
	{
		mode: ChatThreadMode.Readonly,
	},
);

const route = useRoute();
const threadId = computed(() => route.params.threadId as string);

// Resolve reactively so the window rebinds when threadId changes; a destructured
// storeToRefs would stay pinned to the first chat's store.
const chatSession = computed(() => useChatSessionStore(threadId.value));
const thread = computed(() => chatSession.value.thread);
const messages = computed(() => chatSession.value.messages);
const readStates = computed(() => chatSession.value.readStates);
const hasMore = computed(() => chatSession.value.hasMore);
const selfMemberId = computed(() => chatSession.value.selfMemberId);

const snoozedStore = useChatSnoozedStore();
// AC_03.02.01: an active chat offers Snooze after its newest message, unless
// it is already snoozed or is not a contact-center chat
const isSnoozeOffered = computed(
	() =>
		props.mode === ChatThreadMode.Active &&
		snoozedStore.canSnooze(threadId.value),
);

const chatActions = [
	ChatComposerAction.Attach,
	ChatComposerAction.Emoji,
	ChatComposerAction.Send,
];

// ui-chats never calls SDK methods. The timeline reads up to its newest
// message on the server (the one seen may still be sending), once per message.
function handleSeen() {
	chatSession.value.markRead().catch(() => {
		// a read receipt is not worth an error banner; the next one catches up
	});
}
</script>

<style scoped>
.the-chat-thread {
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
