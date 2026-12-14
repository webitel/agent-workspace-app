<template>
	<wt-table
		class="transfer-bots-table"
		:data="dataList"
		:headers="shownHeaders"
		:active-row="selectedRow"
		:loading="isLoading"
		:on-loading="onLoading"
		:selectable="false"
		:grid-actions="false"
		data-key="id"
		headless
		lazy
		@row-click="onRowClick"
	>
		<template #name="{ item }">
			<div class="transfer-bots-table__cell">
				<wt-avatar
					bot
					:size="ComponentSize.SM"
				/>
				{{ item.name }}
			</div>
		</template>

		<template #description="{ item }">
			<div class="transfer-bots-table__cell">
				{{ item.description }}
			</div>
		</template>

		<template #empty>
			{{ t('ui.call.transfer.emptyList') }}
		</template>
	</wt-table>
</template>

<script
	setup
	lang="ts"
>
import { ComponentSize } from '@webitel/ui-sdk/enums';
import { storeToRefs } from 'pinia';
import { computed, onUnmounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { TransferFilterName } from '../../../../../ui/transfer/enums/TransferFilterName.enum';
import { useTransferBotsDataListStore } from '../store/transferBotsDataList';
import type { TransferBotRow } from '../types/ChatTransfer.types';

const props = defineProps<{
	search: string;
}>();

const selectedRowId = defineModel<string | null>('selectedRowId', {
	default: null,
});

const { t } = useI18n();

const store = useTransferBotsDataListStore();
const { setupStore, appendToDataList, addFilter, $reset } = store;
const { dataList, shownHeaders, next, isLoading } = storeToRefs(store);

// same loading scheme as the Agents tab (ADR-0016): the first page comes from
// the store's filter watcher once the search filter is added after setupStore
function applySearch(search: string): void {
	addFilter({
		name: TransferFilterName.Search,
		value: search,
	});
}

async function loadFirstPage(): Promise<void> {
	await setupStore();
	applySearch(props.search);
}

async function onLoading(): Promise<void> {
	if (isLoading.value || !next.value) return;
	await appendToDataList();
}

watch(() => props.search, applySearch);

loadFirstPage();

onUnmounted($reset);

const selectedRow = computed(
	() => dataList.value.find((row) => row.id === selectedRowId.value) ?? null,
);

// a second click on the selected row clears it, as on the Agents tab
function onRowClick({ data: row }: { data: TransferBotRow }): void {
	selectedRowId.value = selectedRowId.value === row.id ? null : row.id;
}
</script>

<style scoped>
.transfer-bots-table__cell {
	display: flex;
	align-items: center;
	gap: var(--spacing-xs);
	cursor: pointer;
}

.transfer-bots-table :deep(tbody td) {
	vertical-align: middle;
}

.wt-avatar {
	flex-shrink: 0;
}
</style>
