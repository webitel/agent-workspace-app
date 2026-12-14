import type { DatalistTableHeader } from '@webitel/ui-datalist';

/**
 * @author Oleksandr Palonnyi
 * the status column is 150px in the Figma "Transfer Call" frame, as on the
 * Agents tab. wt-table reads a header's `width` as the column's min-width, not
 * a fixed width
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
const STATUS_COLUMN_WIDTH = '150px';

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
		width: STATUS_COLUMN_WIDTH,
	},
];
