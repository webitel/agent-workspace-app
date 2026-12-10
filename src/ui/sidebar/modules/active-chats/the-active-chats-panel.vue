<template>
	<div class="active-chats-panel">
		<sidebar-section-header :title="title" />
		<contact-card-by-id
			v-if="contactId"
			:contact-id="contactId"
		/>
		<contact-card-unknown v-else-if="isUnknownSelected" />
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
import ContactCardById from '../../components/contact/contact-card-by-id.vue';
import ContactCardUnknown from '../../components/contact/contact-card-unknown.vue';
import ContactPanelEmpty from '../../components/contact/contact-panel-empty.vue';
import SidebarSectionHeader from '../../components/sidebar-section-header.vue';
import { useSidebarSelectionStore } from '../../store/sidebar-selection';

/**
 * The right panel of the Chats page's Active tab: the CRM contact an operator
 * picked for the clicked thread, an unknown contact for a thread without one
 * [WS-44](https://webitel.atlassian.net/browse/WS-44)
 */
const { t } = useI18n();

const { contactId, isUnknownSelected } = storeToRefs(
	useSidebarSelectionStore(),
);

const title = computed(() =>
	contactId.value ? t('ui.sidebar.contact.profile') : t('objects.contact', 2),
);
</script>

<style scoped>
.active-chats-panel {
	display: flex;
	flex-direction: column;
	gap: var(--spacing-xs);
}
</style>
