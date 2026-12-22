<template>
	<div class="chat-panel">
		<chat-info-panel :content="content" />
		<template v-if="isCreateFormOpen">
			<sidebar-section-header :title="t('ui.sidebar.contact.addContacts')" />
			<contact-create-form
				:is-saving="isCreateFormSaving"
				:initial-draft="createFormDraft"
				@submit="saveContact"
				@cancel="closeCreateForm"
			/>
		</template>
		<template v-else-if="!isContactHidden">
			<contact-identification
				:contacts="contacts"
				:is-loading="isLoading"
				:is-linked-contact-unavailable="isLinkedContactUnavailable"
				:can-select-lone-contact="!hasBoundContact"
				:can-select="isChatActive"
				:can-search="isChatActive"
				:can-add-communication="isChatActive"
				:is-search-active="isSearchActive"
				@select="selectContact"
				@changed="reloadContact"
				@search="search"
			>
				<template #actions>
					<wt-button
						v-if="isChatActive"
						@click="openCreateForm"
					>
						{{ t('reusable.create') }}
					</wt-button>
				</template>
			</contact-identification>
		</template>
	</div>
</template>

<script setup lang="ts">
import { ChatThreadMode } from '@webitel/ui-chats/v2';
import { WtButton } from '@webitel/ui-sdk/components';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Task } from 'webitel-sdk';

import { useChatContact } from '../../../../features/chats/modules/contact/composables/useChatContact';
import ChatInfoPanel from '../../../../features/chats/modules/info/components/chat-info-panel.vue';
import { toChatInfoPanelContent } from '../../../../features/chats/modules/info/scripts/toChatInfoPanelContent';
import { findClientContact } from '../../../../features/chats/scripts/findClientContact';
import { toChatThreadMode } from '../../../../features/chats/scripts/toChatThreadMode';
import { useChatSessionStore } from '../../../../features/chats/store/chat-session';
import { useProcessingStore } from '../../../../features/processing/store/processing';
import { useContactCreationForm } from '../../components/contact/composables/useContactCreationForm';
import type { NewContactDraft } from '../../components/contact/contact-create-form.types';
import ContactCreateForm from '../../components/contact/contact-create-form.vue';
import ContactIdentification from '../../components/contact/contact-identification.vue';
import SidebarSectionHeader from '../../components/sidebar-section-header.vue';

// The chat open on the page, by its task; the sidebar shows this panel only
// while the chat has one.
const props = defineProps<{
	task: Task;
	threadId: string;
}>();

const { t } = useI18n();

// A chat with a task has a session (ADR-0007), its window's included; its
// thread is the full one, read over REST once the session has loaded it.
const thread = computed(() => useChatSessionStore(props.threadId).thread);

const content = computed(() =>
	toChatInfoPanelContent({
		task: props.task,
		thread: thread.value,
	}),
);

const {
	contacts,
	isLoading,
	isContactHidden,
	isLinkedContactUnavailable,
	isSearchActive,
	hasBoundContact,
	selectContact,
	bindCreatedContact,
	reloadContact,
	search,
} = useChatContact(() => props.threadId);

// Contacts are chosen, searched for, created and given phones and emails only
// in a chat the agent has accepted and that has not ended: an offer is only
// previewed, as in cc-workspaces (ADR-0042).
const isPostProcessing = computed(
	() => useProcessingStore(props.task).isPostProcessing,
);
const isChatActive = computed(
	() =>
		toChatThreadMode(props.task, isPostProcessing.value) ===
		ChatThreadMode.Active,
);

const {
	isCreateFormOpen,
	isCreateFormSaving,
	openCreateForm,
	closeCreateForm,
	saveContact,
} = useContactCreationForm({
	communicationId: () => props.threadId,
	isActive: isChatActive,
	link: bindCreatedContact,
});

// the form starts with what the chat knows of its client
const createFormDraft = computed<
	Partial<Pick<NewContactDraft, 'name' | 'phoneNumber'>>
>(() => {
	const client = findClientContact(thread.value?.members);
	return {
		name: client?.name ?? '',
		phoneNumber: client?.phone ?? '',
	};
});
</script>

<style scoped>
.chat-panel {
	display: flex;
	flex-direction: column;
	gap: var(--spacing-xs);
	height: 100%;
}
</style>
