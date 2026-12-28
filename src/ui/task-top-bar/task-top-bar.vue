<template>
	<header class="task-top-bar">
		<div
			class="task-top-bar__identity"
			:class="{ 'task-top-bar__identity--loading': isLoading }"
		>
			<slot name="leading" />
			<div class="task-top-bar__info">
				<span class="task-top-bar__name-line">
					<span class="task-top-bar__name ws-typo-body-2-bold">
						{{ name || t('ui.reusable.unknownContact') }}
					</span>
					<slot name="name-append" />
				</span>
				<span
					v-if="subtitle"
					class="task-top-bar__subtitle"
				>
					<span
						v-if="subtitleLabel"
						class="task-top-bar__subtitle-label ws-typo-caption-bold"
					>
						{{ subtitleLabel }}:
					</span>
					<span class="task-top-bar__subtitle-value ws-typo-caption">
						{{ subtitle }}
					</span>
				</span>
			</div>
			<wt-loader
				v-if="isLoading"
				class="task-top-bar__loader"
				:size="ComponentSize.SM"
			/>
		</div>

		<div class="task-top-bar__trailing">
			<slot name="status" />
			<slot name="actions" />
		</div>
	</header>
</template>

<script setup lang="ts">
import { WtLoader } from '@webitel/ui-sdk/components';
import { ComponentSize } from '@webitel/ui-sdk/enums';
import { useI18n } from 'vue-i18n';

/**
 * The header row of a task's window, a call or a chat: who it is with, a
 * status area (a timer) and an actions area. Channel-neutral, like the offer card — chats
 * and calls fill it from their own objects and bring their own leading icon or
 * avatar, timer and actions through the slots, so nothing here knows about
 * either SDK.
 */
defineProps<{
	/** Absent renders "Unknown contact". */
	name?: string;
	/**
	 * Whoever the task is with is not known yet: a loader covers the identity.
	 * The status and the actions do not wait for it.
	 */
	isLoading?: boolean;
	/** A username, a masked number, a queue — whatever the channel leads with. */
	subtitle?: string;
	/** Names the subtitle, rendered as `Queue: …`; without it the value stands alone. */
	subtitleLabel?: string;
}>();

const { t } = useI18n();
</script>

<style scoped>
.task-top-bar {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: center;
	gap: var(--wt-ws-chat-page-sizes-top-bar-gap);
	padding: var(--wt-ws-chat-page-sizes-top-bar-padding-y)
		var(--wt-ws-chat-page-sizes-top-bar-padding-right)
		var(--wt-ws-chat-page-sizes-top-bar-padding-y)
		var(--wt-ws-chat-page-sizes-top-bar-padding-left);
	border-radius: var(--wt-ws-chat-page-sizes-top-bar-border-radius);
	background: var(--wt-ws-chat-page-colors-top-bar-background);
	overflow: clip;
}

/* wraps the timer and actions underneath once the queue would drop below its
   minimum width (the design's container-query frames) */
.task-top-bar__identity {
	display: flex;
	flex: 1 1 250px;
	align-items: center;
	gap: var(--wt-ws-chat-page-sizes-top-bar-gap);
	min-width: 0;
	position: relative;
}

/* hidden, not removed: the content keeps the height, so nothing moves when the
   loader goes */
.task-top-bar__identity--loading {
	visibility: hidden;
}

.task-top-bar__loader {
	position: absolute;
	inset: 0;
	margin: auto;
	visibility: visible;
}

.task-top-bar__info {
	display: flex;
	flex: 1;
	flex-direction: column;
	justify-content: center;
	min-width: 0;
	color: var(--text-main-color);
}

.task-top-bar__name-line {
	display: flex;
	align-items: center;
	gap: var(--spacing-2xs);
	min-width: 0;
}

.task-top-bar__name {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.task-top-bar__subtitle {
	display: flex;
	gap: var(--spacing-2xs);
	min-width: 150px;
	font-style: italic;
}

.task-top-bar__subtitle-label {
	white-space: nowrap;
}

.task-top-bar__subtitle-value {
	flex: 1;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

/* never squeezed: once the line runs out it wraps under the identity instead,
   and squeezing it collapsed the action buttons' icons */
.task-top-bar__trailing {
	display: flex;
	flex-shrink: 0;
	align-items: center;
	gap: var(--wt-ws-chat-page-sizes-top-bar-gap);
	margin-left: auto;
}
</style>
