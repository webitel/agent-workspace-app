<template>
	<wt-popup
		v-if="isShown"
		:size="ComponentSize.SM"
		@close="close"
	>
		<template #title>
			{{ t('ui.connectionLost.title') }}
		</template>

		<template #main>
			<div class="the-connection-lost-popup__content">
				<img
					class="the-connection-lost-popup__image"
					:src="image.src"
					alt=""
				>
				<p>{{ t('ui.connectionLost.text') }}</p>
			</div>
		</template>

		<template #actions>
			<wt-button
				:color="ButtonColor.SUCCESS"
				@click="reloadPage"
			>
				{{ t('ui.connectionLost.reload') }}
			</wt-button>
			<wt-button
				:color="ButtonColor.SECONDARY"
				@click="close"
			>
				{{ t('reusable.close') }}
			</wt-button>
		</template>
	</wt-popup>
</template>

<script setup lang="ts">
import { ButtonColor, ComponentSize } from '@webitel/ui-sdk/enums';
import { useI18n } from 'vue-i18n';

import connectionLostImage from '../assets/connection-lost-animation.svg';
import { useConnectionLost } from '../composables/useConnectionLost';
import { useConnectionLostSound } from '../composables/useConnectionLostSound';

const { t } = useI18n();

const { isShown, close } = useConnectionLost();
useConnectionLostSound(isShown);

// loaded in advance: when the popup is shown there is no network to load it over
const image = new Image();
image.src = connectionLostImage;

const reloadPage = () => window.location.reload();
</script>

<style scoped>
.the-connection-lost-popup__content {
	display: flex;
	flex-direction: column;
	align-items: center;
	text-align: center;
}

.the-connection-lost-popup__image {
	width: 180px;
	height: 180px;
	margin: var(--spacing-sm) auto;
}
</style>
