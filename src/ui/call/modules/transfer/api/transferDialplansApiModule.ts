import { DialplansAPI } from '@webitel/api-services/api';
import type { EngineListRoutingOutboundCall } from '@webitel/api-services/gen/models';

import { toTransferDialplanRows } from '../scripts/toTransferDialplanRows';
import type { TransferDialplanRow } from '../types/CallTransfer.types';

/**
 * @author Oleksandr Palonnyi
 * only dialplans that allow a transfer are listed, as in cc-workspaces: the
 * backend refuses a transfer to any other. A disabled dialplan is not left out,
 * as the endpoint has no filter for it (docs/adr/0044-transfer-dialplans-list.md)
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-274](https://webitel.atlassian.net/browse/WS-274)
 */
export const transferDialplansApiModule = {
	getList: async (
		params: Record<string, unknown> = {},
	): Promise<{
		items: TransferDialplanRow[];
		next: boolean;
	}> => {
		// KNOWN-ISSUE(KI-77, WS-274): disabled dialplans are listed
		const response: EngineListRoutingOutboundCall = await DialplansAPI.getList({
			...params,
			allowTransfer: true,
		});

		return {
			items: toTransferDialplanRows(response.items ?? []),
			next: !!response.next,
		};
	},
};
