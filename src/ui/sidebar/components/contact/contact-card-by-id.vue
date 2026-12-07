<template>
	<div class="contact-card-by-id">
		<wt-loader v-if="isLoading" />
		<contact-card
			v-else-if="contact"
			:contact="contact"
			:can-add-communication="canAddCommunication"
			@changed="reload"
		/>
	</div>
</template>

<script setup lang="ts">
import { toRef } from 'vue';
import { useContact } from './composables/useContact';
import ContactCard from './contact-card.vue';

/**
 * The contact card of a contact known only by its id (a table row's, a
 * selection's), loaded with its every field and reloaded in place, with no
 * loader, once the card changed it
 * [WS-186](https://webitel.atlassian.net/browse/WS-186)
 */
const props = defineProps<{
	contactId: string;
	/**
	 * whether a phone or an email can be added; only the Contacts page turns it
	 * on, the other panels show the card read-only
	 * [WS-171](https://webitel.atlassian.net/browse/WS-171)
	 */
	canAddCommunication?: boolean;
}>();

const { contact, isLoading, reload } = useContact(toRef(props, 'contactId'));
</script>

<style scoped>
.contact-card-by-id {
	display: flex;
	flex-direction: column;
	height: 100%;
}

.contact-card-by-id .wt-loader {
	margin: auto;
}
</style>
