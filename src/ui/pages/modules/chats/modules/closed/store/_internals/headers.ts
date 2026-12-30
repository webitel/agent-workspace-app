import type { DatalistTableHeader } from '@webitel/ui-datalist';
import { SortSymbols } from '@webitel/ui-sdk/scripts/sortQueryAdapters';

// Name sorts by the counterpart's name as the agent sees it, worked out by the
// left threads endpoint itself.
// KNOWN-ISSUE(KI-65, WS-46): sorts and searches by the messenger name
export const headers: DatalistTableHeader[] = [
	{
		value: 'name',
		locale: 'reusable.name',
		show: true,
		field: 'name',
		sort: SortSymbols.NONE,
	},
	{
		value: 'source',
		locale: 'cases.source',
		show: true,
		field: 'channel_name',
		sort: SortSymbols.NONE,
	},
	{
		value: 'queue',
		locale: [
			'objects.queue.queue',
			1,
		],
		show: true,
		field: 'queue_name',
		sort: SortSymbols.NONE,
	},
	{
		value: 'startedAt',
		locale: 'ui.reusable.startedAt',
		show: true,
		field: 'created_at',
		sort: SortSymbols.ASC,
	},
	{
		value: 'endedAt',
		locale: 'ui.reusable.endedAt',
		show: true,
		field: 'updated_at',
		sort: SortSymbols.NONE,
	},
	{
		value: 'username',
		locale: 'ui.reusable.username',
		show: true,
		field: 'username',
	},
	{
		value: 'message',
		locale: 'ui.reusable.message',
		show: true,
		field: 'message',
	},
	{
		value: 'duration',
		locale: 'vocabulary.duration',
		show: true,
		field: 'duration',
		sort: SortSymbols.NONE,
	},
];
