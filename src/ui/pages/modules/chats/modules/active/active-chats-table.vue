<template>
	<div class="chats-active-table">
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
				<username-table-cell
					:name="item.name"
					clickable
					@click="selectContactOrUnknown(item.crmContactId)"
				/>
			</template>

			<template #source="{ item }">
				<chat-source-table-cell
					:type="item.sourceType"
					:name="item.source"
				/>
			</template>

			<!-- empty for a thread the agent is not a member of -->
			<template #startedAt="{ item }">
				<template v-if="item.startedAt !== undefined">
					{{ formatDate(item.startedAt, FormatDateMode.DATETIME) }}
				</template>
			</template>

			<template #duration="{ item }">
				<template v-if="item.duration !== undefined">
					{{ convertDuration(item.duration) }}
				</template>
			</template>

			<template #actions="{ item }">
				<wt-icon-btn
					icon="ws-chat"
					:size="ComponentSize.SM"
					:color="IconColor.CHAT"
					@click="chatsStore.openChat(item.id)"
				/>
			</template>
		</wt-table>
	</div>
</template>

<script setup lang="ts">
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
import { useChatsStore } from '../../../../../../features/chats/store/chats';
import { useSidebarSelectionStore } from '../../../../../sidebar/store/sidebar-selection';
import UsernameTableCell from '../../../../components/username-table-cell.vue';
import ChatSourceTableCell from '../../components/chat-source-table-cell.vue';
import { useActiveChatsDataListStore } from './store/active-chats';

const store = useActiveChatsDataListStore();
const chatsStore = useChatsStore();

// The panel shows CRM contacts only: a thread with no contact picked by an
// operator opens as an unknown contact (ADR-0019)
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

initialize().finally(() => {
	isInitializing.value = false;
});
</script>

<style scoped>
.wt-icon-btn {
	margin: var(--spacing-xs);
}
</style>
