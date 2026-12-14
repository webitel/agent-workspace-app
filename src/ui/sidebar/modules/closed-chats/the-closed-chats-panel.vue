<template>
	<div class="closed-chats-panel">
		<sidebar-section-header :title="title" />
		<contact-card-by-id
			v-if="shownContactId"
			:contact-id="shownContactId"
		/>
		<contact-card-unknown v-else-if="isUnknownShown" />
		<contact-panel-empty
			v-else
			:title="t('ui.sidebar.contact.selectContact.title')"
			:text="t('ui.sidebar.contact.selectContact.text')"
		/>
	</div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useIsContactHidden } from '../../components/contact/composables/useIsContactHidden';
import ContactCardById from '../../components/contact/contact-card-by-id.vue';
import ContactCardUnknown from '../../components/contact/contact-card-unknown.vue';
import ContactPanelEmpty from '../../components/contact/contact-panel-empty.vue';
import SidebarSectionHeader from '../../components/sidebar-section-header.vue';
import { useSidebarSelectionStore } from '../../store/sidebar-selection';

/**
 * The right panel of the Chats page's Closed tab: the CRM contact an operator
 * picked for the clicked row's thread, an unknown contact for a thread without
 * one or when contacts are hidden. Read-only: a phone or an email is added
 * only during a live communication or on the Contacts page
 * [WS-88](https://webitel.atlassian.net/browse/WS-88)
 */
const { t } = useI18n();

const { contactId, isUnknownSelected } = storeToRefs(
	useSidebarSelectionStore(),
);
const isContactHidden = useIsContactHidden();

const shownContactId = computed(() =>
	isContactHidden.value ? null : contactId.value,
);
const isUnknownShown = computed(
	() => isUnknownSelected.value || Boolean(contactId.value),
);

const title = computed(() =>
	shownContactId.value
		? t('ui.sidebar.contact.profile')
		: t('objects.contact', 2),
);
</script>

<style scoped>
.closed-chats-panel {
	display: flex;
	flex-direction: column;
	gap: var(--spacing-xs);
}
</style>
