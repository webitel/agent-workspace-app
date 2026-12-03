<template>
	<empty-state-block
		:image="image ?? emptyContact"
		:title="title"
		:text="text"
		:width="width"
	>
		<template
			v-if="slots.actions"
			#actions
		>
			<slot name="actions" />
		</template>
	</empty-state-block>
</template>

<script setup lang="ts">
import emptyContact from '../../../../app/assets/ws-empty-contact.svg';
import EmptyStateBlock from '../../../components/empty-state-block/empty-state-block.vue';

withDefaults(
	defineProps<{
		title?: string;
		text?: string;
		image?: string;
		width?: string;
	}>(),
	{
		width: '88',
	},
);

const slots = defineSlots<{
	actions?: () => unknown;
}>();
</script>
