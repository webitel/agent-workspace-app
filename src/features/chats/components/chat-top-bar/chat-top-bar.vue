<template>
	<task-top-bar
		class="chat-top-bar"
		:name="header.name"
		:is-name-loading="isNameLoading"
		:subtitle="header.queueName"
		:subtitle-label="t('objects.queue.queue')"
	>
		<template #leading>
			<!-- an offered chat rings like the offer card (АС_05.01.03); once
			     accepted it is a live chat again -->
			<wt-icon
				v-if="isOffered"
				:color="IconColor.INFO"
				icon="bell"
			/>
			<wt-icon
				v-else
				:color="IconColor.SUCCESS"
				icon="ws-chat-clock"
			/>
			<wt-avatar
				:username="header.name"
				size="sm"
			/>
		</template>

		<template #status>
			<post-processing-timer
				v-if="isPostProcessing"
				:task="task"
			/>
		</template>

		<template #actions>
			<!-- an offer the agent is looking at before choosing (AC_06.01.04): the
			     same two buttons as the offer card, through the same store, so the
			     two share one in-flight lock -->
			<task-top-bar-offer-actions
				v-if="isOffered"
				:pending="offersStore.pendingAction(offerId)"
				@accept="offersStore.accept(offerId)"
				@decline="offersStore.decline(offerId)"
			/>
			<template v-else>
				<!-- not in the MVP: pinning a chat (AC_03.01.01 p.6); the button
				     holds its place -->
				<wt-button
					:aria-label="t('ui.pages.chats.topBar.pin')"
					color="secondary"
					icon="pin"
					size="sm"
					variant="text"
					width-by-content
					disabled
				/>

				<wt-divider
					class="chat-top-bar__divider"
					variant="vertical"
				/>

				<wt-button
					:aria-label="t('ui.pages.chats.topBar.transfer')"
					color="transfer"
					icon="chat-transfer--filled"
					size="sm"
					:disabled="!threadId || isPostProcessing"
					@click="isTransferPopupOpen = true"
				/>
				<wt-button
					v-if="!isPostProcessing"
					v-tooltip="{ value: t('ui.pages.chats.topBar.end'), disabled: isEnding }"
					:loading="isEnding"
					:aria-label="t('ui.pages.chats.topBar.end')"
					color="error"
					icon="chat-end--filled"
					size="sm"
					@click="end"
				/>

				<chat-transfer-popup
					v-if="isTransferPopupOpen && threadId"
					:thread-id="threadId"
					@close="isTransferPopupOpen = false"
				/>
			</template>
		</template>
	</task-top-bar>
</template>

<script setup lang="ts">
import { IconColor } from '@webitel/ui-sdk/enums';
import { eventBus } from '@webitel/ui-sdk/scripts';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Task } from 'webitel-sdk';
import { useHotkey } from '../../../../ui/hotkeys/composables/useHotkey';
import { HotkeyAction } from '../../../../ui/hotkeys/enums/HotkeyAction.enum';
import { useOffersStore } from '../../../../ui/notifications/modules/offers/store/offers';
import TaskTopBar from '../../../../ui/task-top-bar/task-top-bar.vue';
import TaskTopBarOfferActions from '../../../../ui/task-top-bar/task-top-bar-offer-actions.vue';
import PostProcessingTimer from '../../../processing/components/post-processing-timer.vue';
import { useProcessingStore } from '../../../processing/store/processing';
import ChatTransferPopup from '../../modules/transfer/components/chat-transfer-popup.vue';
import { findClientContact } from '../../scripts/findClientContact';
import { toChatHeader } from '../../scripts/toChatHeader';
import { useChatSessionStore } from '../../store/chat-session';
import { useChatsStore } from '../../store/chats';

const props = defineProps<{
	task: Task;
}>();

const { t } = useI18n();
const chatsStore = useChatsStore();
const offersStore = useOffersStore();

// The offer card and this bar are one offer: it is keyed by the task, and it
// lives only while the chat is still being offered to the agent.
const offerId = computed(() => String(props.task.id));
const isOffered = computed(() => offersStore.hasOffer(offerId.value));
const isPostProcessing = computed(
	() => useProcessingStore(props.task).isPostProcessing,
);

// the thread is what is transferred; the task only carries its id
const threadId = computed(() => props.task.thread?.id);
const isTransferPopupOpen = ref(false);

// The thread the task carries has no member contacts; the session's, read over
// REST, has the client's. Until the session has read it, or when the read
// failed, the bar has no name, not "Unknown contact": nobody knows yet.
// KNOWN-ISSUE(KI-34): the preview has no channel or client contact
const sessionThread = computed(() =>
	threadId.value ? useChatSessionStore(threadId.value).thread : null,
);
const isNameLoading = computed(
	() => Boolean(threadId.value) && !sessionThread.value,
);
const header = computed(() =>
	toChatHeader({
		client: findClientContact(sessionThread.value?.members),
		queueName: props.task.queue?.name,
	}),
);

// Stays on after the request resolves: the backend flips the task's state only
// later, and a second click in between would fire against a chat already ending.
const isEnding = ref(false);

// One bar serves every chat the window shows; a pending end or an open
// transfer popup is not the next chat's.
watch(
	() => props.task.id,
	() => {
		isEnding.value = false;
		isTransferPopupOpen.value = false;
	},
);

// a chat that went into post-processing has nothing left to transfer, so a
// popup opened before that is closed
watch(isPostProcessing, (isProcessing) => {
	if (isProcessing) isTransferPopupOpen.value = false;
});

async function end() {
	isEnding.value = true;
	try {
		await chatsStore.endChat(props.task);
	} catch (err) {
		isEnding.value = false;
		eventBus.$emit('notification', {
			type: 'error',
			text: err instanceof Error ? err.message : String(err),
		});
	}
}

const canTransfer = computed(
	() => !isOffered.value && Boolean(threadId.value) && !isPostProcessing.value,
);

/**
 * @author Polina Sukhorukova
 * The chat window's chat is the hotkey target for ending and transferring, and
 * the bar does what its buttons do: Alt+E declines an offered chat and ends an
 * accepted one, Alt+T opens or closes the transfer popup. Whatever the bar cannot
 * do at the moment, the press stops here rather than reaching the live call.
 * Mute and hold are not a chat's, so those go on to the live call
 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
 */
useHotkey(HotkeyAction.End, () => {
	if (isOffered.value) offersStore.decline(offerId.value);
	else if (!isPostProcessing.value && !isEnding.value) end();
});
useHotkey(HotkeyAction.ToggleTransfer, () => {
	if (isTransferPopupOpen.value) isTransferPopupOpen.value = false;
	else if (canTransfer.value) isTransferPopupOpen.value = true;
});
</script>

<style scoped>
/* a vertical divider is as tall as its container, which sets no height of its
   own; stretched, it spans the buttons as in DES-730 */
.chat-top-bar__divider {
	align-self: stretch;
	min-height: auto;
	padding: 0;
}
</style>
