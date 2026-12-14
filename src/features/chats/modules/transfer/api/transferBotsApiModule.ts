import { applyTransform, notify } from '@webitel/api-services/api/transformers';
import { contactsService } from '../../../api/chatSdk';
import { toTransferBotRows } from '../scripts/toTransferBotRows';
import type { TransferBotRow } from '../types/ChatTransfer.types';

/**
 * The domain's bots are the IM contacts flagged as bots (WS-47). The table
 * store passes its search filter as `search`; the contacts search takes `q`.
 * A failed load is notified like the Agents tab's, so it does not read as an
 * empty list
 */
export const transferBotsApiModule = {
	getList: async ({
		page,
		size,
		search,
	}: {
		page?: number;
		size?: number;
		search?: string;
	} = {}): Promise<{
		items: TransferBotRow[];
		next: boolean;
	}> => {
		try {
			const response = await contactsService.fetchContacts({
				page,
				size,
				q: search || undefined,
				onlyBots: true,
			});

			return {
				items: toTransferBotRows(response.items ?? []),
				next: !!response.next,
			};
		} catch (err) {
			throw applyTransform(err, [
				notify,
			]);
		}
	},
};
