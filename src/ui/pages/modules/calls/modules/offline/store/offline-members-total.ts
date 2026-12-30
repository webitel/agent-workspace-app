import { acceptHMRUpdate, defineStore } from 'pinia';
import { ref } from 'vue';

import { getOfflineMembersTotal } from '../api/getOfflineMembersTotal';

export const useOfflineMembersTotalStore = defineStore(
	'ui/calls/offline/members-total',
	() => {
		const offlineMembersTotal = ref<number | undefined>(undefined);

		let latestRequestId = 0;

		/**
		 * @author Oleksandr Palonnyi
		 * Nothing pushes changes to offline members, so the count is read on
		 * demand (KNOWN-ISSUE(KI-60, WS-127)). Reads can overlap (the page
		 * opening, the agent calling a member), and only the latest one is kept,
		 * so an older answer that comes back last does not overwrite a newer
		 * count. A failed read keeps the last count rather than showing none.
		 * [WS-127](https://webitel.atlassian.net/browse/WS-127) [NWS][FE] US_12.06. Дзвінки. Індикатори у вкладках
		 */
		const loadOfflineMembersTotal = async (): Promise<void> => {
			latestRequestId += 1;
			const requestId = latestRequestId;

			try {
				const total = await getOfflineMembersTotal();
				if (requestId === latestRequestId) {
					offlineMembersTotal.value = total;
				}
			} catch (err) {
				console.error('[calls] reading the offline members total failed', err);
			}
		};

		return {
			offlineMembersTotal,

			loadOfflineMembersTotal,
		};
	},
);

if (import.meta.hot) {
	import.meta.hot.accept(
		acceptHMRUpdate(useOfflineMembersTotalStore, import.meta.hot),
	);
}
