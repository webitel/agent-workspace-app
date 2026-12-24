<template>
	<div class="call-panel">
		<call-info-panel :content="content" />
		<template v-if="isCreateFormOpen">
			<sidebar-section-header :title="t('ui.sidebar.contact.addContacts')" />
			<contact-create-form
				:is-saving="isCreateFormSaving"
				@submit="saveContact"
				@cancel="closeCreateForm"
			/>
		</template>
		<template v-else-if="!isContactHidden">
			<contact-identification
				:contacts="contacts"
				:is-loading="isLoading"
				:is-linked-contact-unavailable="isLinkedContactUnavailable"
				:can-select="isCallActive"
				:can-search="isCallActive"
				:can-add-communication="isCallActive"
				:is-search-active="isSearchActive"
				@select="selectContact"
				@changed="reloadContact"
				@search="search"
			>
				<template #actions>
					<!-- KNOWN-ISSUE(KI-44): the spec is silent on CREATE beside a contact -->
					<wt-button
						v-if="isCallActive"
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
import { WtButton } from '@webitel/ui-sdk/components';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { type Call, CallActions } from 'webitel-sdk';
import { useCallContact } from '../../../../features/calls/modules/contact/composables/useCallContact';
import CallInfoPanel from '../../../../features/calls/modules/info/components/call-info-panel/call-info-panel.vue';
import { toCallInfoPanelContent } from '../../../../features/calls/modules/info/scripts/toCallInfoPanelContent';
import { useContactCreationForm } from '../../components/contact/composables/useContactCreationForm';
import ContactCreateForm from '../../components/contact/contact-create-form.vue';
import ContactIdentification from '../../components/contact/contact-identification.vue';
import SidebarSectionHeader from '../../components/sidebar-section-header.vue';

// The call open on the page; the sidebar shows this panel only while it exists.
const props = defineProps<{
	call: Call;
}>();

const { t } = useI18n();

const content = computed(() => toCallInfoPanelContent(props.call));

const {
	contacts,
	isLoading,
	isContactHidden,
	isLinkedContactUnavailable,
	isSearchActive,
	selectContact,
	linkCreatedContact,
	reloadContact,
	search,
} = useCallContact(() => props.call);

// contacts are created, linked and given phones and emails only while the
// call is live, as in cc-workspaces: not while ringing, nor after hangup (WS-195)
// KNOWN-ISSUE(KI-41): the spec is silent on post-processing
const isCallActive = computed(
	() =>
		props.call.state === CallActions.Active ||
		props.call.state === CallActions.Hold,
);

const {
	isCreateFormOpen,
	isCreateFormSaving,
	openCreateForm,
	closeCreateForm,
	saveContact,
} = useContactCreationForm({
	communicationId: () => props.call.id,
	isActive: isCallActive,
	link: linkCreatedContact,
});
</script>

<style scoped>
.call-panel {
	display: flex;
	flex-direction: column;
	gap: var(--spacing-xs);
	height: 100%;
}
</style>
