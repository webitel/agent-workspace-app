<template>
	<wt-table
		class="transfer-users-table"
		:data="dataList"
		:headers="shownHeaders"
		:active-row="selectedRow"
		clickable-rows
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
			<div class="transfer-users-table__cell">
				<username-table-cell :name="item.name" />
			</div>
		</template>

		<template #status="{ item }">
			<transfer-status-cell :status="item.status" />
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
import { storeToRefs } from 'pinia';
import { computed, onUnmounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import UsernameTableCell from '../../../../../../pages/components/username-table-cell.vue';
import TransferStatusCell from '../../../../../../transfer/components/transfer-status-cell.vue';
import { TransferFilterName } from '../../../../../../transfer/enums/TransferFilterName.enum';
import { useTransferUsersDataListStore } from '../store/transferUsersDataList';
import type { TransferUserRow } from '../types/TransferUser.types';

const props = defineProps<{
	search: string;
}>();

const selectedRowId = defineModel<string | null>('selectedRowId', {
	default: null,
});

const { t } = useI18n();

const store = useTransferUsersDataListStore();
const { setupStore, appendToDataList, addFilter } = store;
const { dataList, shownHeaders, next, isLoading } = storeToRefs(store);

/**
 * @author Oleksandr Palonnyi
 * same loading scheme as the Agents tab (transfer-agents-table.vue): the first
 * page comes from the store's filter watcher once the search filter is added
 * after setupStore (ADR-0016)
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-273](https://webitel.atlassian.net/browse/WS-273)
 */
// KNOWN-ISSUE(KI-49, WS-95): a stale answer can replace a newer list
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

/**
 * @author Oleksandr Palonnyi
 * only the rows are cleared, not `$reset`, the same as on the Agents tab:
 * a reset would make the set-up store reload a list no longer shown (ADR-0029)
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-273](https://webitel.atlassian.net/browse/WS-273)
 */
onUnmounted(() => {
	dataList.value = [];
});

const selectedRow = computed(
	() => dataList.value.find((row) => row.id === selectedRowId.value) ?? null,
);

/**
 * @author Oleksandr Palonnyi
 * a row that is gone from the list must not stay selected, the same as on the
 * Agents tab (ADR-0016)
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-273](https://webitel.atlassian.net/browse/WS-273)
 */
watch(selectedRow, (row) => {
	if (!row) selectedRowId.value = null;
});

/**
 * @author Oleksandr Palonnyi
 * a second click on the selected row clears the selection (AC_13.07.10)
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-273](https://webitel.atlassian.net/browse/WS-273)
 */
function onRowClick({ data: row }: { data: TransferUserRow }): void {
	selectedRowId.value = selectedRowId.value === row.id ? null : row.id;
}
</script>

<style scoped>
.transfer-users-table__cell {
	display: flex;
	align-items: center;
	gap: var(--spacing-xs);
}

/**
 * @author Oleksandr Palonnyi
 * the table theme aligns every cell to the top, so the status cell sat above
 * the name, which the avatar makes taller; same as on the Agents tab
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-273](https://webitel.atlassian.net/browse/WS-273)
 */
.transfer-users-table :deep(tbody td) {
	vertical-align: middle;
}
</style>
