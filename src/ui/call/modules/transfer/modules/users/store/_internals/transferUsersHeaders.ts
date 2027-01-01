import type { DatalistTableHeader } from '@webitel/ui-datalist';

export const transferUsersHeaders: DatalistTableHeader[] = [
	{
		value: 'name',
		locale: 'ui.call.transfer.columns.name',
		show: true,
		field: 'name',
	},
	{
		value: 'status',
		locale: 'reusable.status',
		show: true,
		field: 'status',
		width: '150px',
	},
];
