import { createTableStore } from '@webitel/ui-datalist';

import { transferBotsApiModule } from '../api/transferBotsApiModule';
import type { TransferBotRow } from '../types/ChatTransfer.types';
import { transferBotsHeaders } from './_internals/transferBotsHeaders';

// persistence is off, as for the call transfer lists (ADR-0016): the list
// lives in a popup, and its search must not land in the route query
export const useTransferBotsDataListStore = createTableStore<TransferBotRow>(
	'chats/transfer/bots/datalist',
	{
		apiModule: transferBotsApiModule,
		headers: transferBotsHeaders,
		isAppendDataList: true,
		disablePersistence: true,
	},
);
