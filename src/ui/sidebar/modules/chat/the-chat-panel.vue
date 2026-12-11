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
				:is-unlinked="isUnlinked"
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
import { ContactsAPI } from '@webitel/api-services/api';
import type { WebitelContactsContact } from '@webitel/api-services/gen/models';
import { ChatThreadMode } from '@webitel/ui-chats/v2';
import { WtButton } from '@webitel/ui-sdk/components';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Task } from 'webitel-sdk';

import { useChatContact } from '../../../../features/chats/modules/contact/composables/useChatContact';
import ChatInfoPanel from '../../../../features/chats/modules/info/components/chat-info-panel.vue';
import { toChatInfoPanelContent } from '../../../../features/chats/modules/info/scripts/toChatInfoPanelContent';
import { findClientContact } from '../../../../features/chats/scripts/findClientContact';
import { toChatThreadMode } from '../../../../features/chats/scripts/toChatThreadMode';
import { useChatSessionStore } from '../../../../features/chats/store/chat-session';
import { useProcessingStore } from '../../../../features/processing/store/processing';
import { useContactCreation } from '../../components/contact/composables/useContactCreation';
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
	isUnlinked,
	selectContact,
	bindCreatedContact,
	reloadContact,
	search,
} = useChatContact(() => props.threadId);

// Contacts are chosen, searched for, created and given phones and emails only
// in a chat the agent has accepted and that has not ended: an offer is only
// previewed, as in cc-workspaces (ADR-0037).
const isPostProcessing = computed(
	() => useProcessingStore(props.task).isPostProcessing,
);
const isChatActive = computed(
	() =>
		toChatThreadMode(props.task, isPostProcessing.value) ===
		ChatThreadMode.Active,
);

const { isSaving, createContact } = useContactCreation();

// the form stays, saving, until the created contact is bound, as for a call (ADR-0032)
const isBinding = ref(false);
const isCreateFormSaving = computed(() => isSaving.value || isBinding.value);

const isCreateFormOpen = ref(false);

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

function openCreateForm() {
	isCreateFormOpen.value = true;
}

function closeCreateForm() {
	isCreateFormOpen.value = false;
}

/**
 * A contact created in the chat is bound to it at once, as SELECT binds one.
 * Only to the chat it was created for: if the agent has moved to another chat
 * or this one has ended meanwhile, the contact is created and left unbound.
 */
async function saveContact(draft: NewContactDraft) {
	const threadId = props.threadId;
	const createdContactId = await createContact(draft);
	if (!createdContactId) return;
	if (props.threadId !== threadId || !isChatActive.value) return;

	isBinding.value = true;
	try {
		const createdContact: WebitelContactsContact = await ContactsAPI.get({
			itemId: createdContactId,
		});
		if (props.threadId !== threadId || !isChatActive.value) return;
		await bindCreatedContact(createdContact);
	} catch {
		// api-services has notified the agent; the contact is created and left unbound
	} finally {
		isBinding.value = false;
		if (props.threadId === threadId) closeCreateForm();
	}
}

watch(() => props.threadId, closeCreateForm);

watch(isChatActive, (isActive) => {
	if (!isActive) closeCreateForm();
});
</script>

<style scoped>
.chat-panel {
	display: flex;
	flex-direction: column;
	gap: var(--spacing-xs);
}
</style>
