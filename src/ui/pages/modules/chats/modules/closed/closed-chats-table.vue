<template>
	<div class="chats-closed-table">
		<wt-table
			:data="dataList"
			:headers="shownHeaders"
			:lazy="true"
			:selectable="false"
			:on-loading="onLoading"
			data-key="id"
			sortable
			fixed-actions
			resizable-columns
			reorderable-columns
			@sort="(column, order) => updateSort(column, order)"
			@column-resize="columnResize"
			@column-reorder="columnReorder"
		>
			<template #name="{ item }">
				<!-- a period in which the client wrote nothing has no name to click:
				     the thread's contact is in the Closed chat's own panel -->
				<username-table-cell
					:name="item.name"
					:clickable="Boolean(item.name)"
					@click="selectContactOrUnknown(item.crmContactId)"
				/>
			</template>

			<template #source="{ item }">
				<chat-source-table-cell
					:type="item.sourceType"
					:name="item.source"
				/>
			</template>

			<template #startedAt="{ item }">
				{{ formatOptionalDate(item.startedAt) }}
			</template>

			<template #endedAt="{ item }">
				{{ formatOptionalDate(item.endedAt) }}
			</template>

			<template #duration="{ item }">
				{{ item.duration === undefined ? '' : convertDuration(item.duration) }}
			</template>

			<template #actions="{ item }">
				<wt-icon-btn
					icon="ws-chat"
					:size="ComponentSize.SM"
					:color="IconColor.CHAT"
					@click="openChat(item)"
				/>
			</template>
		</wt-table>
	</div>
</template>

<script setup lang="ts">
import { createLeftThread } from '@webitel/chat-web-sdk';
import { WtTable } from '@webitel/ui-sdk/components';
import {
	ComponentSize,
	FormatDateMode,
	IconColor,
} from '@webitel/ui-sdk/enums';
import { convertDuration } from '@webitel/ui-sdk/scripts';
import { formatDate } from '@webitel/ui-sdk/utils';
import { storeToRefs } from 'pinia';
import { ref } from 'vue';
import { serviceConfig } from '../../../../../../features/chats/api/chatSdk';
import { seedClosedChat } from '../../../../../../features/chats/modules/closed/store/closed-chat';
import { useChatsStore } from '../../../../../../features/chats/store/chats';
import { useSidebarSelectionStore } from '../../../../../sidebar/store/sidebar-selection';
import UsernameTableCell from '../../../../components/username-table-cell.vue';
import ChatSourceTableCell from '../../components/chat-source-table-cell.vue';
import type { ClosedChatRow } from './api/closedChatsApiModule';
import { useClosedChatsDataListStore } from './store/closed-chats';

const store = useClosedChatsDataListStore();
const chatsStore = useChatsStore();
const { selectContactOrUnknown } = useSidebarSelectionStore();

const {
	initialize,
	appendToDataList,
	updateSort,
	columnResize,
	columnReorder,
} = store;
const { dataList, shownHeaders, next, isLoading } = storeToRefs(store);

const isInitializing = ref(true);

const onLoading = async () => {
	if (isInitializing.value || isLoading.value || !next.value) return;
	await appendToDataList();
};

const formatOptionalDate = (timestamp?: number) =>
	timestamp === undefined ? '' : formatDate(timestamp, FormatDateMode.DATETIME);

// A row is one membership period; the chat it opens is its thread. A thread
// the agent is a member of again opens as an active chat (ADR-0010).
// openChat pushes the chat window route; a plain router.push would be sent
// back to /chats, since the workspace only keeps chats opened through it
const openChat = (row: ClosedChatRow) => {
	seedClosedChat(
		createLeftThread(row.thread, {
			serviceConfig,
		}),
	);
	chatsStore.openChat(row.threadId);
};

initialize().finally(() => {
	isInitializing.value = false;
});
</script>

<style scoped>
.wt-icon-btn {
	padding: var(--spacing-xs);
}
</style>
