<template>
	<wt-table
		class="transfer-agents-table"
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
			<div class="transfer-agents-table__cell">
				<username-table-cell :name="item.name" />
			</div>
		</template>

		<template #status="{ item }">
			<div class="transfer-agents-table__cell">
				<wt-badge
					:hidden="!item.status"
					:icon-badge="item.status"
					:color-variable="getBadgeColorVariable(item.status)"
				/>
				<!-- KNOWN-ISSUE(KI-51, WS-95): `wt-badge` cannot show a text, so the label is drawn beside it -->
				{{ getStatusLabel(item.status) }}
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
import { storeToRefs } from 'pinia';
import { computed, onUnmounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import UsernameTableCell from '../../pages/components/username-table-cell.vue';
import type { TransferAgentStatus } from '../enums/TransferAgentStatus.enum';
import { TransferFilterName } from '../enums/TransferFilterName.enum';
import { TRANSFER_AGENT_BADGE_COLOR_VARIABLES } from '../mappings/transferAgentStatusColors';
import { TRANSFER_AGENT_STATUS_LABEL_KEYS } from '../mappings/transferAgentStatusLabelKeys';
import { useTransferAgentsDataListStore } from '../store/transferAgentsDataList';
import type { TransferAgentRow } from '../types/TransferAgent.types';

const props = defineProps<{
	search: string;
}>();

const selectedRowId = defineModel<string | null>('selectedRowId', {
	default: null,
});

const { t } = useI18n();

const store = useTransferAgentsDataListStore();
const { setupStore, appendToDataList, addFilter, $reset } = store;
const { dataList, shownHeaders, next, isLoading } = storeToRefs(store);

/**
 * @author Oleksandr Palonnyi
 * the first page is loaded by the store's own filter watcher, which reloads
 * from page 1 whenever a filter changes once the store is set up. Adding the
 * search filter after setupStore is that change, so every mount loads exactly
 * once; `initialize` would load as well and, on a remount, race the watcher.
 * The store is a singleton and the popup opens many times, so it is reset on
 * unmount, which also drops the search filter for the next mount to add.
 * addFilter replaces a filter of the same name, so a search typed while the
 * store is still being set up needs no separate path
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
// KNOWN-ISSUE(KI-49, WS-95): `createTableStore` applies the last answer to
// arrive, so a slow answer to an older search can replace a newer list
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

function getBadgeColorVariable(
	status?: TransferAgentStatus,
): string | undefined {
	return status && TRANSFER_AGENT_BADGE_COLOR_VARIABLES[status];
}

/**
 * @author Oleksandr Palonnyi
 * TODO: the label is drawn beside wt-badge by hand until the component can
 * show a status text itself; refactor after that component update
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
function getStatusLabel(status?: TransferAgentStatus): string {
	return status ? t(TRANSFER_AGENT_STATUS_LABEL_KEYS[status]) : '';
}

/**
 * @author Oleksandr Palonnyi
 * wt-table paints its active row itself (ui-sdk >= 26.12.26), so the selected
 * row needs no token or class of the table's own, see ADR-0027
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
const selectedRow = computed(
	() => dataList.value.find((row) => row.id === selectedRowId.value) ?? null,
);

/**
 * @author Oleksandr Palonnyi
 * a second click on the selected row clears the selection, as AC_13.07.10
 * describes for the Users tab; it is applied to every tab so they behave alike
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
function onRowClick({ data: row }: { data: TransferAgentRow }): void {
	selectedRowId.value = selectedRowId.value === row.id ? null : row.id;
}
</script>

<style scoped>
.transfer-agents-table__cell {
	display: flex;
	align-items: center;
	gap: var(--spacing-xs);
}

.transfer-agents-table :deep(tbody tr) {
	cursor: pointer;
}

/* the table theme aligns every cell to the top, so a short cell sat above the
   name, which the avatar makes taller */
.transfer-agents-table :deep(tbody td) {
	vertical-align: middle;
}

/* without a slot wt-badge is a 0×0 box and its dot hangs below the text line */
.wt-badge {
	flex-shrink: 0;
	width: var(--wt-badge-size);
	height: var(--wt-badge-size);
}
</style>
