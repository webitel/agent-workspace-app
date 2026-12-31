<template>
	<section class="variables-table">
		<wt-message
			v-if="error"
			class="variables-table__error"
			color="error"
		>
			<span>{{ t('ui.variables.loadError') }}</span>
			<wt-button
				:loading="isLoading"
				color="secondary"
				size="sm"
				variant="text"
				@click="emit('retry')"
			>
				{{ t('reusable.retry') }}
			</wt-button>
		</wt-message>

		<!-- nothing to show yet, and still waiting on the first answer -->
		<wt-loader v-if="isPending && !rows.length" />

		<wt-table
			v-else-if="rows.length"
			:data="sortedRows"
			:headers="headers"
			:selectable="false"
			:grid-actions="false"
			sortable
			resizable-columns
			data-key="id"
			@sort="handleSort"
			@column-resize="onColumnResize"
		>
			<template #key="{ item }">
				<span class="variables-table__cell ws-typo-body-1-bold">
					{{ item.key }}
				</span>
			</template>
			<template #value="{ item }">
				<span class="variables-table__cell">{{ item.value }}</span>
			</template>
		</wt-table>

		<!-- a failed read has its own message above; no "empty" on top of it -->
		<wt-empty
			v-else-if="!error"
			:image="emptyImage"
			:text="t('ui.variables.empty')"
		/>
	</section>
</template>

<script setup lang="ts">
import { useLocalStorage } from '@vueuse/core';
import {
	WtButton,
	WtEmpty,
	WtLoader,
	WtMessage,
	WtTable,
} from '@webitel/ui-sdk/components';
import type { WtTableHeader } from '@webitel/ui-sdk/components/wt-table/types/WtTable';
import { SortSymbols } from '@webitel/ui-sdk/scripts';
import emptyTableDark from '@webitel/ui-sdk/src/modules/TableComponentModule/_internals/assets/empty-table-dark.svg';
import emptyTableLight from '@webitel/ui-sdk/src/modules/TableComponentModule/_internals/assets/empty-table-light.svg';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

import { useAppearanceStore } from '../../appearance/store/appearanceStore';
import { sortVariableRows } from '../scripts/sortVariableRows';
import type { VariableRow, VariableSort } from '../types/Variables.types';

/**
 * A sortable Key/Value table of an interaction's variables, whichever one it
 * is. It only displays: where the rows come from, how they are fetched and when
 * they are refreshed belong to the caller. Its sort is its own state, so a
 * caller showing another interaction in the same place gives it a new `key`.
 */
const props = defineProps<{
	rows: VariableRow[];
	/** the rows are fetched, and no answer has come yet */
	isPending?: boolean;
	/** a (re)fetch is running; busies the retry button */
	isLoading?: boolean;
	/** the last fetch failed; the rows from before it stay on screen */
	error?: unknown;
}>();

const emit = defineEmits<{
	retry: [];
}>();

const { t } = useI18n();
const appearanceStore = useAppearanceStore();

const emptyImage = computed(() =>
	appearanceStore.darkMode ? emptyTableDark : emptyTableLight,
);

const sort = ref<VariableSort | null>(null);
const sortedRows = computed(() => sortVariableRows(props.rows, sort.value));

type VariableColumnField = VariableSort['field'];

/**
 * @author Oleksandr Palonnyi
 * localStorage is shared by every Webitel app on the origin, so the key is
 * scoped by app and module.
 * [WS-91](https://webitel.atlassian.net/browse/WS-91) [NWS][FE] US_13.02. Активний дзвінок. Вкладки Info i Post-processing
 */
const VARIABLES_TABLE_COLUMN_WIDTHS_STORAGE_KEY =
	'agent-workspace-app/variables/column-widths';

const resizedColumnWidths = useLocalStorage<
	Partial<Record<VariableColumnField, string>>
>(VARIABLES_TABLE_COLUMN_WIDTHS_STORAGE_KEY, {});

const widthOf = (field: VariableColumnField) => {
	const width = resizedColumnWidths.value[field];
	return width
		? {
				width,
				resized: true,
			}
		: {};
};

const sortOf = (field: VariableSort['field']) =>
	sort.value?.field === field ? sort.value.order : SortSymbols.NONE;

const headers = computed<WtTableHeader[]>(() => [
	{
		value: 'key',
		field: 'key',
		locale: [
			'vocabulary.keys',
			1,
		],
		sort: sortOf('key'),
		...widthOf('key'),
	},
	{
		value: 'value',
		field: 'value',
		locale: [
			'vocabulary.values',
			1,
		],
		sort: sortOf('value'),
		...widthOf('value'),
	},
]);

function onColumnResize({
	columnName,
	columnWidth,
}: {
	columnName: VariableColumnField;
	columnWidth: string;
}) {
	resizedColumnWidths.value = {
		...resizedColumnWidths.value,
		[columnName]: columnWidth,
	};
}

function handleSort(
	header: WtTableHeader,
	order: VariableSort['order'] | typeof SortSymbols.NONE,
) {
	sort.value =
		order === SortSymbols.NONE
			? null
			: {
					field: header.field as VariableSort['field'],
					order,
				};
}
</script>

<style scoped>
.variables-table {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
}

.variables-table :deep(.p-datatable:not(.wt-table--fixed-columns) .p-datatable-table) {
	table-layout: fixed;
}

.variables-table
	:deep(.p-datatable:not(.wt-table--fixed-columns) th[data-column-key]) {
	width: 50%;
}

.variables-table__error {
	margin-bottom: var(--spacing-xs);
}

.variables-table__cell {
	white-space: normal;
	overflow-wrap: anywhere;
}
</style>
