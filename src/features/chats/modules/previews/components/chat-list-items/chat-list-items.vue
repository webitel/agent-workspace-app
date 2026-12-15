<template>
	<div class="chat-list-items wt-scrollbar">
		<ul>
			<li
				v-for="chat in chatListStore.currentTasks"
				:key="chat.id"
			>
				<chat-preview :task="(chat as Task)" />
				<wt-divider />
			</li>
		</ul>
		<!-- remounted per loaded page: it reports only changes of visibility, so a
		     page that left the end in view (internal chats hidden) would ask no more -->
		<wt-intersection-observer
			v-if="chatListStore.currentTab === ChatListTab.Active"
			:key="chatListStore.threadIds.length"
			:can-load-more="chatListStore.hasMore && !chatListStore.isLoadingMore"
			:loading="chatListStore.isLoadingMore"
			@next="chatListStore.loadMore"
		/>
	</div>
</template>

<script
	setup
	lang="ts"
>
import { WtDivider, WtIntersectionObserver } from '@webitel/ui-sdk/components';
import { type Task } from 'webitel-sdk';

import { ChatListTab } from '../../enums/ChatListTab.enum';
import { useChatListStore } from '../../store/chat-list';
import ChatPreview from '../chat-preview/chat-preview.vue';

const chatListStore = useChatListStore();
</script>

<style scoped>
.chat-list-items {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
}
</style>
