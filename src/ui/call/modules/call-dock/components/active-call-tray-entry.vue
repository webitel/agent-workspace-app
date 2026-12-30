<template>
	<div
		ref="root"
		class="active-call-tray-entry"
		:class="{
			'active-call-tray-entry--expanded': expanded,
		}"
	>
		<slide-up-overlay :is-open="expanded">
			<call-dock
				:preview="preview"
				:displayed-time="timer.formatted.value"
				@open-full-view="emit('openFullView')"
				:can-bridge="canBridge"
				@toggle-mute="emit('toggleMute')"
				@toggle-hold="emit('toggleHold')"
				@transfer="emit('transfer')"
				@bridge="emit('bridge')"
				@hangup="emit('hangup')"
				@send-digit="emit('sendDigit', $event)"
			/>
		</slide-up-overlay>

		<floating-call-widget
			class="active-call-tray-entry__widget"
			:preview="preview"
			:displayed-time="timer.formatted.value"
			@toggle-expand="emit('update:expanded', !expanded)"
			@open-full-view="emit('openFullView')"
		/>
	</div>
</template>

<script
	setup
	lang="ts"
>
import { type MaybeElementRef, onClickOutside } from '@vueuse/core';
import { useTemplateRef } from 'vue';

import SlideUpOverlay from '../../../../components/slide-up-overlay/slide-up-overlay.vue';
import { useActiveCallTimer } from '../composables/useActiveCallTimer';
import type { ActiveCallContent } from '../types/ActiveCallContent.types';
import CallDock from './call-dock.vue';
import FloatingCallWidget from './floating-call-widget.vue';

const props = defineProps<{
	preview: ActiveCallContent;
	expanded: boolean;
	canBridge: boolean;
	/**
	 * @author Oleksandr Palonnyi
	 * Elements the host renders beside the dock (the numpad panel), whose clicks are
	 * not an outside click: the numpad can be open when the dock expands by itself on
	 * an answer, and its first key would collapse the dock again
	 * [WS-155](https://webitel.atlassian.net/browse/WS-155) [NWS][FE] Відкривати плажку активного дзвінка в розгорнутому стані після прийняття вихідного дзвінка
	 */
	outsideClickIgnoredTargets?: MaybeElementRef[];
}>();

const emit = defineEmits<{
	'update:expanded': [
		isExpanded: boolean,
	];
	openFullView: [];
	toggleMute: [];
	toggleHold: [];
	transfer: [];
	bridge: [];
	hangup: [];
	sendDigit: [
		digit: string,
	];
}>();

const root = useTemplateRef<HTMLElement>('root');

/**
 * @author Oleksandr Palonnyi
 * a click outside the opened dock collapses it (AC_14.02.05); the guard keeps
 * the collapsed pill from emitting on every click elsewhere on the page
 * [WS-23](https://webitel.atlassian.net/browse/WS-23)
 */
onClickOutside(
	root,
	() => {
		if (props.expanded) emit('update:expanded', false);
	},
	{
		ignore: () => props.outsideClickIgnoredTargets ?? [],
	},
);

/**
 * @author Oleksandr Palonnyi
 * one timer for the pill and the dock chip, so the two never show different
 * times and only one interval runs per call
 * [WS-23](https://webitel.atlassian.net/browse/WS-23)
 */
const timer = useActiveCallTimer({
	answeredAt: () => props.preview.answeredAt,
	isHold: () => props.preview.isHold,
});
</script>

<style scoped>
.active-call-tray-entry {
	position: relative;
}

/**
 * @author Oleksandr Palonnyi
 * while expanded the tray entry takes the dock's width, so the dock does not
 * cover the neighbouring pills
 * [WS-23](https://webitel.atlassian.net/browse/WS-23)
 */
.active-call-tray-entry--expanded {
	width: var(--wt-ws-call-dock-sizes-root-min-width);
}

/**
 * @author Oleksandr Palonnyi
 * the entry widens at once, but the dock takes `--transition` to slide up over
 * the pill; a pill stretched with the entry showed at the dock's width until it
 * was covered. the pill keeps its own width, and the entry's extra width stays
 * empty until the dock fills it
 * [WS-225](https://webitel.atlassian.net/browse/WS-225)
 */
.active-call-tray-entry__widget {
	width: fit-content;
}
</style>
