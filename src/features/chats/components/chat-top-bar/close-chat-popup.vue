<template>
	<wt-popup
		:size="ComponentSize.SM"
		:height="ComponentSize.SM"
		@close="emit('close')"
	>
		<template #title>
			{{ t('ui.pages.chats.closeChatPopup.closeChat') }}
		</template>

		<template #main>
			<div class="close-chat-popup__main">
				<p class="ws-typo-body-2">{{ t('ui.pages.chats.closeChatPopup.message') }}</p>
			</div>
		</template>

		<template #actions>
			<wt-button
				:color="ButtonColor.ERROR"
				@click="emit('confirm')"
			>
				{{ t('ui.pages.chats.closeChatPopup.closeChat') }}
			</wt-button>
			<wt-button
				:color="ButtonColor.SECONDARY"
				@click="emit('close')"
			>
				{{ t('reusable.cancel') }}
			</wt-button>
		</template>
	</wt-popup>
</template>

<script
	setup
	lang="ts"
>
import { ButtonColor, ComponentSize } from '@webitel/ui-sdk/enums';
import { useI18n } from 'vue-i18n';

const emit = defineEmits<{
	confirm: [];
	close: [];
}>();

const { t } = useI18n();
</script>

<style scoped>
.close-chat-popup__main {
	display: flex;
	align-items: center;
	justify-content: center;
	height: 100%;
	text-align: center;
}
</style>
