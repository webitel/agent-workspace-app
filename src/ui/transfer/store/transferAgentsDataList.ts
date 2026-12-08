import { createTableStore } from '@webitel/ui-datalist';

import { useUserinfoStore } from '../../../features/userinfo/stores/userinfoStore';
import { transferAgentsApiModule } from '../api/transferAgentsApiModule';
import type { TransferAgentRow } from '../types/TransferAgent.types';
import { transferAgentsHeaders } from './_internals/transferAgentsHeaders';

/**
 * @author Oleksandr Palonnyi
 * persistence is off: the list lives in a popup, and its search must not land
 * in the route query of the page beneath. Shared by the call and the chat
 * transfer popups, which are never open at once
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
export const useTransferAgentsDataListStore =
	createTableStore<TransferAgentRow>('ui/transfer/agents/datalist', {
		apiModule: {
			getList: (params: Record<string, unknown> = {}) =>
				transferAgentsApiModule.getList({
					...params,
					notUserId: useUserinfoStore().userId,
				}),
		},
		headers: transferAgentsHeaders,
		isAppendDataList: true,
		disablePersistence: true,
	});
