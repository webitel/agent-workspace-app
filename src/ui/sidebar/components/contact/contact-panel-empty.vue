<template>
	<empty-state-block
		:image="image ?? emptyContact"
		:title="title"
		:text="text"
		:image-size="imageSize"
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
import { ComponentSize } from '@webitel/ui-sdk/enums';
import emptyContactDark from '../../../../app/assets/ws-empty-contact-dark.svg';
import emptyContactLight from '../../../../app/assets/ws-empty-contact-light.svg';
import { useThemedImage } from '../../../../app/composables/useThemedImage';
import EmptyStateBlock from '../../../components/empty-state-block/empty-state-block.vue';

withDefaults(
	defineProps<{
		title?: string;
		text?: string;
		image?: string;
		imageSize?: ComponentSize;
	}>(),
	{
		imageSize: ComponentSize.XS,
	},
);

const slots = defineSlots<{
	actions?: () => unknown;
}>();

const emptyContact = useThemedImage({
	light: emptyContactLight,
	dark: emptyContactDark,
});
</script>
