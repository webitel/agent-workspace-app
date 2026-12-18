import type { DatalistTableHeader } from '@webitel/ui-datalist';
import { createFilterConfig, FilterOption } from '@webitel/ui-datalist/filters';
import { SortSymbols } from '@webitel/ui-sdk/scripts/sortQueryAdapters';

export const headers: DatalistTableHeader[] = [
	// KNOWN-ISSUE(KI-56, WS-29): no API field sorts like the column
	{
		value: 'name',
		locale: 'reusable.name',
		show: true,
		// virtual field, expanded to API fields in callsHistoryApiModule
		field: 'name',
		width: '256px',
	},
	{
		value: 'createdAt',
		locale: 'reusable.dateTime',
		show: true,
		field: 'created_at',
		width: '170px',
		sort: SortSymbols.NONE,
		filter: createFilterConfig({
			name: FilterOption.CreatedAt,
		}),
	},
	{
		value: 'duration',
		locale: 'objects.totalDuration',
		show: true,
		field: 'duration',
		width: '140px',
		sort: SortSymbols.NONE,
	},
	{
		value: 'phone',
		locale: 'ui.reusable.phoneNumber',
		show: true,
		// virtual field, expanded to API fields in callsHistoryApiModule
		field: 'phone',
		width: '220px',
	},
	{
		value: 'metrics',
		locale: 'ui.pages.history.calls.table.mos',
		show: true,
		field: 'quality_metrics',
		width: '100px',
	},
];
