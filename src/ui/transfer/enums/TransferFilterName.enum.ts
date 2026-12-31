// the filter every transfer table adds for its search field; the tables'
// api modules read it as `search`
export const TransferFilterName = {
	Search: 'search',
} as const;
export type TransferFilterName =
	(typeof TransferFilterName)[keyof typeof TransferFilterName];
