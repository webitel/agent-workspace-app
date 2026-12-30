import { createTableStore } from '@webitel/ui-datalist';

import { transferDialplansApiModule } from '../api/transferDialplansApiModule';
import type { TransferDialplanRow } from '../types/CallTransfer.types';
import { transferDialplansHeaders } from './_internals/transferDialplansHeaders';

/**
 * @author Oleksandr Palonnyi
 * persistence is off: the list lives in a popup, and its search must not land
 * in the route query of the page beneath
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-274](https://webitel.atlassian.net/browse/WS-274)
 */
export const useTransferDialplansDataListStore =
	createTableStore<TransferDialplanRow>(
		'ui/calls/transfer/dialplans/datalist',
		{
			apiModule: transferDialplansApiModule,
			headers: transferDialplansHeaders,
			isAppendDataList: true,
			disablePersistence: true,
		},
	);
