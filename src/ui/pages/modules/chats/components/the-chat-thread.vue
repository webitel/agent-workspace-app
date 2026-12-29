<template>
	<section
		ref="root"
		class="the-chat-thread"
		@keydown.capture="handleKeydown"
	>
		<chat-thread
			v-if="thread"
			ref="chat-thread"
			v-model:draft="draft"
			:thread="thread"
			:messages="messages"
			:read-states="readStates"
			:self-member-id="selfMemberId"
			:mode="props.mode"
			:has-more="hasMore"
			:unread-from-id="unreadFromId"
			:unread-count="unreadCount"
			:actions="chatActions"
			:on-send="quickReplies.isOpen.value ? undefined : chatSession.sendText"
			@load-more="chatSession.loadMore"
			@attach="chatSession.sendFiles"
			@retry="handleRetry"
			@seen="handleSeen"
			@bottom-change="handleBottomChange"
			@compose="chatSession.dismissUnread"
		>
			<template
				v-if="isSnoozeOffered"
				#history-end
			>
				<chat-snooze-button :thread-id="threadId" />
			</template>
			<template #actions="{ focus, disabled }">
				<quick-replies-button
					:is-open="quickReplies.isOpen.value"
					:disabled="disabled"
					@toggle="toggleQuickReplies(focus)"
				/>
			</template>
		</chat-thread>

		<!-- over the message history only, which ui-chats offers no slot for -->
		<teleport
			v-if="historyEl"
			:to="historyEl"
		>
			<slide-up-overlay
				class="the-chat-thread__quick-replies"
				:is-open="quickReplies.isOpen.value"
			>
				<quick-replies-panel
					ref="quick-replies-panel"
					:search="quickReplies.search.value"
					@pick="quickReplies.pick"
					@close="quickReplies.close"
				/>
			</slide-up-overlay>
		</teleport>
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
import {
	computed,
	onBeforeUnmount,
	onMounted,
	ref,
	shallowRef,
	useTemplateRef,
	watch,
} from 'vue';
import { useRoute } from 'vue-router';
import ChatSnoozeButton from '../../../../../features/chats/components/chat-snooze-button/chat-snooze-button.vue';
import { useChatSnoozedStore } from '../../../../../features/chats/modules/chat-previews-list/modules/tabs/store/chat-snoozed';
import QuickRepliesButton from '../../../../../features/chats/modules/quick-replies/components/quick-replies-button.vue';
import QuickRepliesPanel from '../../../../../features/chats/modules/quick-replies/components/quick-replies-panel.vue';
import { useQuickReplies } from '../../../../../features/chats/modules/quick-replies/composables/useQuickReplies';
import { toQuickReplyVariables } from '../../../../../features/chats/modules/quick-replies/scripts/toQuickReplyVariables';
import {
	hasChatSession,
	useChatSessionStore,
} from '../../../../../features/chats/store/chat-session';
import { useChatVariablesStore } from '../../../../../features/chats/store/chat-variables';
import { useChatsStore } from '../../../../../features/chats/store/chats';
import type { ChatMessage } from '../../../../../features/chats/types/ChatSession.types';
import SlideUpOverlay from '../../../../components/slide-up-overlay/slide-up-overlay.vue';
import { useHotkey } from '../../../../hotkeys/composables/useHotkey';
import { HotkeyAction } from '../../../../hotkeys/enums/HotkeyAction.enum';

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
const unreadFromId = computed(() => chatSession.value.unreadFromId);
const unreadCount = computed(() => chatSession.value.unreadCount);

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

// Held here rather than by the composer: the quick replies read and replace it.
// Dropped with the chat, as the composer's own was.
const draft = ref('');

const chatsStore = useChatsStore();
const variablesStore = computed(() => useChatVariablesStore(threadId.value));

// US_3.3. A pick never waits for the thread's variables: it fills from what is
// known by then, the refresh on opening has usually answered.
const quickReplies = useQuickReplies({
	draft,
	variables: () =>
		toQuickReplyVariables({
			taskVariables: chatsStore.getTaskByThreadId(threadId.value)?.variables,
			threadVariables: variablesStore.value.variables,
		}),
	onOpen: () => void variablesStore.value.refresh(),
});

const root = useTemplateRef<HTMLElement>('root');
// not `chatThread`: script setup would resolve the <chat-thread> tag to it
const threadView =
	useTemplateRef<InstanceType<typeof ChatThread>>('chat-thread');
const quickRepliesPanel = useTemplateRef<
	InstanceType<typeof QuickRepliesPanel>
>('quick-replies-panel');
const historyEl = shallowRef<HTMLElement | null>(null);

function findHistory() {
	historyEl.value =
		root.value?.querySelector<HTMLElement>('.chat-thread__history') ?? null;
}

// Found as soon as the history renders, not on the first click: the panel's
// teleport has to be in place, closed, before it opens, or that first opening
// mounts it already open and skips the slide-in. The history is there on mount
// when the chat's thread is already loaded, and appears later when it is not.
onMounted(findHistory);
watch(() => thread.value?.id, findHistory, {
	flush: 'post',
});

function toggleQuickReplies(focus: () => void) {
	// the history was rendered anew since (e.g. remounted): find it again
	if (!historyEl.value?.isConnected) findHistory();
	quickReplies.toggle(focus);
}

// while the list is open, the composer's keys drive it (see the panel); a
// closing panel is still mounted while it slides away, and must not take an
// Enter meant to send what was just picked
function handleKeydown(event: KeyboardEvent) {
	if (!quickReplies.isOpen.value) return;
	quickRepliesPanel.value?.handleKeydown(event);
}

watch(threadId, (_threadId, previousThreadId) => {
	draft.value = '';
	quickReplies.reset();
	leaveChat(previousThreadId);
});

function focusComposer() {
	threadView.value?.focus();
}

// After the render: PrimeVue's textarea keeps its own copy of the value, so a
// "/" taken back before the field was given it would stay in the field.
watch(
	draft,
	(value, previous) => {
		if (!historyEl.value?.isConnected) findHistory();
		quickReplies.openOnSlash(value, previous, focusComposer);
	},
	{
		flush: 'post',
	},
);

/**
 * @author Polina Sukhorukova
 * Alt+D clears the draft while the composer's field has focus; with the quick
 * replies open they stay open, searching for nothing. With focus elsewhere the
 * press is declined and stays the browser's own Alt+D
 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
 */
useHotkey(HotkeyAction.ClearDraft, () => {
	if (!threadView.value?.isFocused()) return false;
	draft.value = '';
});

// The chat ending (or turning read-only) swaps the mode on this same instance:
// the composer goes, so its list goes with it rather than covering the history
// and filling a draft nothing shows.
watch(
	() => props.mode,
	(mode) => {
		if (mode !== ChatThreadMode.Active) quickReplies.reset();
	},
);

// ui-chats never calls SDK methods. The timeline reads up to its newest
// message on the server (the one seen may still be sending), once per message.
// An offer is only previewed: the agent has not taken the chat, so nothing is
// read for them until they accept it.
function handleSeen() {
	if (props.mode === ChatThreadMode.Awaiting) return;
	chatSession.value.markRead().catch(() => {
		// a read receipt is not worth an error banner; the next one catches up
	});
}

// US_30.08 "New messages" (ADR-0037). The timeline raises it for messages
// that arrive while the operator does not see the newest ones; an offer is
// only previewed, so nothing counts as seen there. It goes once the operator
// types (`compose`) and when the chat is left (AC_30.08.03).
let isViewAtBottom = false;

function reportAtBottom() {
	chatSession.value.setAtBottom(
		isViewAtBottom && props.mode !== ChatThreadMode.Awaiting,
	);
}

function handleBottomChange(atBottom: boolean) {
	isViewAtBottom = atBottom;
	reportAtBottom();
}

watch(() => props.mode, reportAtBottom);

// a chat left (switched, closed, minimized) drops its divider; its session
// lives on, and what arrives meanwhile is new when the operator comes back
function leaveChat(chatId: string) {
	isViewAtBottom = false;
	// a chat gone from the list has no session; `useChatSessionStore` would start one
	if (!hasChatSession(chatId)) return;
	const session = useChatSessionStore(chatId);
	session.dismissUnread();
	session.setAtBottom(false);
}

// leaving the chats page drops `threadId` from the route first, so the watch
// above has left the chat by then; this covers a window closed in place
onBeforeUnmount(() => leaveChat(threadId.value));

async function handleRetry({ message }: { message: ChatMessage }) {
	await chatSession.value
		.retry({
			message,
		})
		.catch(() => {
			// the timeline shows the message as failed again, with Retry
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

/* the whole history, sliding up from the composer as in cc-workspaces */
.the-chat-thread__quick-replies {
	top: 0;
	right: 0;
}
</style>
