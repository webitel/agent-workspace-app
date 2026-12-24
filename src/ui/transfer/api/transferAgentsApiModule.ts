import { AgentsAPI } from '@webitel/api-services/api';
import { applyTransform } from '@webitel/api-services/api/transformers';
import type { EngineListAgent } from '@webitel/api-services/gen/models';

import { toTransferAgentRows } from '../scripts/toTransferAgentRows';
import type { TransferAgentRow } from '../types/TransferAgent.types';

function mapItemsToTransferAgentRows(response: EngineListAgent): Omit<
	EngineListAgent,
	'items'
> & {
	items: TransferAgentRow[];
} {
	return {
		...response,
		items: toTransferAgentRows(response.items ?? []),
	};
}

/**
 * @author Oleksandr Palonnyi
 * the status column is drawn from two api fields, the agent status and the
 * presence (for DnD), while a header names one, so the presence is requested
 * here, and so is the user, whose id a chat is transferred to (WS-48).
 * The agent themself is not a transfer target and is left out by
 * `notUserId`, which takes user ids; the caller passes it, as an api module
 * does not read stores
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
export const transferAgentsApiModule = {
	getList: async ({
		fields = [],
		notUserId,
		...params
	}: {
		fields?: string[];
		notUserId?: string;
	} & Record<string, unknown> = {}) => {
		const response = await AgentsAPI.getList({
			...params,
			fields: [
				...fields,
				'user_presence_status',
				'user',
			],
			notUserId: notUserId
				? [
						notUserId,
					]
				: undefined,
		});

		return applyTransform(response, [
			mapItemsToTransferAgentRows,
		]);
	},
};
