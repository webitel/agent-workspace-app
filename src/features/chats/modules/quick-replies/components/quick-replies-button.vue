<template>
	<!-- styled as the composer's own attach and emoji buttons -->
	<wt-button
		class="quick-replies-button"
		icon="chat-quick-response"
		color="secondary"
		:variant="props.isOpen ? ButtonVariant.ACTIVE : ButtonVariant.TEXT"
		size="sm"
		:disabled="props.disabled"
		:title="t('objects.quickReplies.quickReplies', 2)"
		@mousedown.prevent
		@click="emit('toggle')"
	/>
</template>

<script
	setup
	lang="ts"
>
import { WtButton } from '@webitel/ui-sdk/components';
import { ButtonVariant } from '@webitel/ui-sdk/enums';
import { useI18n } from 'vue-i18n';

const props = defineProps<{
	isOpen: boolean;
	disabled?: boolean;
}>();

const emit = defineEmits<{
	toggle: [];
}>();

const { t } = useI18n();
</script>
