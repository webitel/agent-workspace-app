<template>
	<!-- TECH-DEBT(TD-18): the title, a reply's name and its text use bare
	     `typo-*`, not `ws-typo-*` -->
	<section class="quick-replies-panel">
		<header class="quick-replies-panel__header">
			<span class="quick-replies-panel__title">
				<wt-icon
					icon="quick-replies"
					:color="IconColor.INFO"
				/>
				<span class="typo-body-1-bold">
					{{ t('objects.quickReplies.quickReplies', 1) }}
				</span>
			</span>
			<wt-icon-btn
				class="quick-replies-panel__close"
				icon="close--filled"
				:title="t('reusable.close')"
				@mousedown.prevent
				@click="emit('close')"
			/>
		</header>

		<div
			ref="body"
			class="quick-replies-panel__body wt-scrollbar"
		>
			<wt-loader
				v-if="isOpening"
				class="quick-replies-panel__loader"
			/>
			<ul
				v-else-if="items.length"
				class="quick-replies-panel__list"
			>
				<template
					v-for="(reply, index) in items"
					:key="reply.id ?? index"
				>
					<wt-divider v-if="index !== 0" />
					<!-- mousedown kept from taking focus: the composer's field stays the search -->
					<li
						class="quick-replies-panel__item"
						:class="{ 'quick-replies-panel__item--highlighted': index === highlighted }"
						@mouseenter="highlighted = index"
						@mousedown.prevent
						@click="pick(reply)"
					>
						<span class="quick-replies-panel__name typo-body-1-bold">
							{{ reply.name }}
						</span>
						<span class="quick-replies-panel__text typo-body-1">
							{{ reply.text }}
						</span>
					</li>
				</template>
			</ul>
			<wt-empty
				v-else
				class="quick-replies-panel__empty"
				:image="emptyImage"
				:text="emptyText"
			/>
			<wt-intersection-observer
				v-if="!isOpening && items.length"
				:can-load-more="hasMore && !isLoadingMore"
				:loading="isLoadingMore"
				@next="loadMore"
			/>
		</div>
	</section>
</template>

<script
	setup
	lang="ts"
>
import type { EngineQuickReply } from '@webitel/api-services/gen/models';
import {
	WtDivider,
	WtEmpty,
	WtIntersectionObserver,
	WtLoader,
} from '@webitel/ui-sdk/components';
import { IconColor } from '@webitel/ui-sdk/enums';
import emptyTableDark from '@webitel/ui-sdk/src/modules/TableComponentModule/_internals/assets/empty-table-dark.svg';
import emptyTableLight from '@webitel/ui-sdk/src/modules/TableComponentModule/_internals/assets/empty-table-light.svg';
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { useThemedImage } from '../../../../../app/composables/useThemedImage';
import { useQuickRepliesList } from '../composables/useQuickRepliesList';

const props = defineProps<{
	/** what the composer's field searches, see useQuickReplies */
	search: string;
}>();

const emit = defineEmits<{
	pick: [
		text: string,
	];
	close: [];
}>();

const { t } = useI18n();

const { items, hasMore, isOpening, isLoadingMore, loadedSearch, loadMore } =
	useQuickRepliesList(() => props.search);

const emptyImage = useThemedImage({
	light: emptyTableLight,
	dark: emptyTableDark,
});

// "none yet" would read as the agent having no replies at all
const emptyText = computed(() =>
	loadedSearch.value
		? t('vocabulary.emptyResultSearch')
		: t('objects.quickReplies.quickRepliesEmpty'),
);

// the reply Enter picks; none until the agent moves onto one
const highlighted = ref(-1);
const body = useTemplateRef<HTMLElement>('body');

// a new search is a new list: nothing in it was chosen yet
watch(loadedSearch, () => {
	highlighted.value = -1;
});

function pick(reply: EngineQuickReply) {
	emit('pick', reply.text ?? '');
}

function moveHighlight(step: 1 | -1) {
	const last = items.value.length - 1;
	// nothing on screen to move over while the loader is held
	if (last < 0 || isOpening.value) return;
	highlighted.value =
		highlighted.value < 0
			? 0
			: Math.min(Math.max(highlighted.value + step, 0), last);
	if (step === 1 && highlighted.value === last) void loadMore();
	void nextTick(() => {
		body.value
			?.querySelectorAll('.quick-replies-panel__item')
			[highlighted.value]?.scrollIntoView({
				block: 'nearest',
			});
	});
}

/**
 * Keys typed in the composer's field while the list is open. The host passes
 * them in on capture, before the field acts on them, so arrows move the
 * highlight instead of the caret and Enter picks instead of sending.
 */
function handleKeydown(event: KeyboardEvent) {
	if (event.isComposing) return;
	switch (event.key) {
		case 'ArrowDown':
		case 'ArrowUp':
			event.preventDefault();
			moveHighlight(event.key === 'ArrowDown' ? 1 : -1);
			break;
		case 'Enter': {
			const reply = items.value[highlighted.value];
			if (!reply || event.shiftKey) return;
			event.preventDefault();
			event.stopPropagation();
			pick(reply);
			break;
		}
		case 'Escape':
			event.preventDefault();
			event.stopPropagation();
			emit('close');
			break;
	}
}

defineExpose({
	handleKeydown,
});
</script>

<style scoped>
.quick-replies-panel {
	display: flex;
	height: 100%;
	flex-direction: column;
	background: var(--content-wrapper-color);
}

.quick-replies-panel__header {
	position: relative;
	display: flex;
	align-items: center;
	justify-content: center;
	flex: 0 0 auto;
	padding: var(--spacing-sm);
}

.quick-replies-panel__title {
	display: flex;
	align-items: center;
	gap: var(--spacing-xs);
}

.quick-replies-panel__close {
	position: absolute;
	right: var(--spacing-sm);
}

.quick-replies-panel__body {
	flex: 1;
	display: flex;
	flex-direction: column;
	min-height: 0;
	overflow-y: auto;
	padding: 0 var(--spacing-sm) var(--spacing-sm);
}

.quick-replies-panel__list {
	display: flex;
	flex-direction: column;
	flex-shrink: 0;
}

.quick-replies-panel__item {
	display: flex;
	flex-direction: column;
	gap: var(--spacing-2xs);
	padding: var(--spacing-sm);
	border-radius: var(--border-radius);
	cursor: pointer;
}

.quick-replies-panel__item--highlighted {
	background: var(--content-wrapper-hover-color);
}

.quick-replies-panel__text {
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.quick-replies-panel__loader,
.quick-replies-panel__empty {
	margin: auto;
}

.quick-replies-panel__empty {
	width: 100%;
}
</style>
