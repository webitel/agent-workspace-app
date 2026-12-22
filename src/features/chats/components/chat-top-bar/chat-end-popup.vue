<template>
	<wt-popup
		:size="ComponentSize.SM"
		:height="ComponentSize.SM"
		@close="emit('close')"
	>
		<template #title>
			{{ t('ui.pages.chats.endPopup.title') }}
		</template>

		<template #main>
			<div class="chat-end-popup__main">
				<wt-icon
					:color="IconColor.ERROR"
					icon="attention"
				/>
				<p>{{ t('ui.pages.chats.endPopup.message') }}</p>
			</div>
		</template>

		<template #actions>
			<wt-button
				:color="ButtonColor.ERROR"
				@click="emit('confirm')"
			>
				{{ t('vocabulary.yes') }}
			</wt-button>
			<wt-button
				:color="ButtonColor.SECONDARY"
				@click="emit('close')"
			>
				{{ t('vocabulary.no') }}
			</wt-button>
		</template>
	</wt-popup>
</template>

<script
	setup
	lang="ts"
>
import { ButtonColor, ComponentSize, IconColor } from '@webitel/ui-sdk/enums';
import { useI18n } from 'vue-i18n';

const emit = defineEmits<{
	confirm: [];
	close: [];
}>();

const { t } = useI18n();
</script>

<style scoped>
.chat-end-popup__main {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: var(--spacing-sm);
	height: 100%;
	text-align: center;
}
</style>
