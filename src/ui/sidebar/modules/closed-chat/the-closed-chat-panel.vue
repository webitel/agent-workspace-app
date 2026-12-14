<template>
	<div class="closed-chat-panel">
		<sidebar-section-header :title="title" />
		<contact-card-by-id
			v-if="shownContactId"
			:contact-id="shownContactId"
		/>
		<contact-card-unknown v-else />
	</div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useIsContactHidden } from '../../components/contact/composables/useIsContactHidden';
import ContactCardById from '../../components/contact/contact-card-by-id.vue';
import ContactCardUnknown from '../../components/contact/contact-card-unknown.vue';
import SidebarSectionHeader from '../../components/sidebar-section-header.vue';

const props = defineProps<{
	/** The CRM contact an operator picked for the thread, if one did. */
	contactId?: string;
}>();

/**
 * The right panel of a Closed chat's window: the contact the chat was with,
 * which is the CRM contact an operator picked for its thread, or an unknown
 * contact for a thread without one or when contacts are hidden. Read-only: a
 * phone or an email is added only during a live communication or on the
 * Contacts page
 * [WS-88](https://webitel.atlassian.net/browse/WS-88)
 */
const { t } = useI18n();

const isContactHidden = useIsContactHidden();

const shownContactId = computed(() =>
	isContactHidden.value ? undefined : props.contactId,
);

const title = computed(() =>
	shownContactId.value
		? t('ui.sidebar.contact.profile')
		: t('objects.contact', 2),
);
</script>

<style scoped>
.closed-chat-panel {
	display: flex;
	flex-direction: column;
	gap: var(--spacing-xs);
}
</style>
