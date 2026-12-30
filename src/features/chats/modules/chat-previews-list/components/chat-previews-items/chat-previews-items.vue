<template>
	<div class="chat-previews-items wt-scrollbar">
		<ul>
			<li
				v-for="threadId in chatPreviewsListStore.currentThreadIds"
				:key="threadId"
			>
				<chat-preview :thread-id="threadId" />
				<wt-divider />
			</li>
		</ul>
		<!-- remounted per loaded page: it reports only changes of visibility, so a
		     page that left the end in view (shorter than the panel, or every
		     thread already listed) would ask no more -->
		<wt-intersection-observer
			v-if="chatPreviewsListStore.currentTab === ChatPreviewsListTab.Active"
			:key="chatPreviewsListStore.loadedPageCount"
			:can-load-more="
				chatPreviewsListStore.hasMore &&
				!chatPreviewsListStore.isLoadingMore &&
				!chatPreviewsListStore.error
			"
			:loading="chatPreviewsListStore.isLoadingMore"
			@next="chatPreviewsListStore.loadMore()"
		/>
	</div>
</template>

<script
	setup
	lang="ts"
>
import { WtDivider, WtIntersectionObserver } from '@webitel/ui-sdk/components';

import { ChatPreviewsListTab } from '../../enums/ChatPreviewsListTab.enum';
import ChatPreview from '../../modules/previews/components/chat-preview/chat-preview.vue';
import { useChatPreviewsListStore } from '../../store/chat-previews-list';

const chatPreviewsListStore = useChatPreviewsListStore();
</script>

<style scoped>
.chat-previews-items {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	scrollbar-gutter: stable;
}
</style>
