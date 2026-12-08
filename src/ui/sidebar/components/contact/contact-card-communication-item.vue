<template>
	<li class="contact-card-communication-item">
		<wt-icon
			v-if="item.icon"
			:icon="item.icon"
			:size="ComponentSize.SM"
		/>
		<span class="contact-card-communication-item__value ws-typo-body-1-bold">
			{{ item.value }}
		</span>
		<!-- per-tab actions, filled by the section (AC_07.07.05) -->
		<slot name="actions" />
	</li>
</template>

<script setup lang="ts">
import { ComponentSize } from '@webitel/ui-sdk/enums';
import type { ContactCommunicationItem } from './scripts/toContactCommunication';

defineProps<{
	item: ContactCommunicationItem;
}>();
</script>

<style scoped>
/*
	@author Polina Sukhorukova
	Every row is as tall as one holding an action button, so tabs whose rows
	have no action (Messaging, Emails) are spaced like Phones
	[WS-196](https://webitel.atlassian.net/browse/WS-196)
*/
.contact-card-communication-item {
	display: flex;
	gap: var(--spacing-xs);
	align-items: center;
	min-width: 0;
	min-height: var(--spacing-lg);
}

.contact-card-communication-item__value {
	flex: 1;
	min-width: 0;
	word-break: break-word;
}
</style>
