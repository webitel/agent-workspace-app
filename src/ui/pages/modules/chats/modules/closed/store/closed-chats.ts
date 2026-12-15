import { createTableStore } from '@webitel/ui-datalist';

import { closedChatsApiModule } from '../api/closedChatsApiModule';
import { headers } from './_internals/headers';

export const useClosedChatsDataListStore = createTableStore(
	'ui/chats/closed/datalist',
	{
		apiModule: closedChatsApiModule,
		headers,
		isAppendDataList: true,
	},
);
