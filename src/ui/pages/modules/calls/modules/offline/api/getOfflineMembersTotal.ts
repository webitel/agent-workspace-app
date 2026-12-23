import { useWebSocketClient } from '../../../../../../../app/api/socket/composables/useWebSocketClient';

const TOTAL_FIELD = 'total';

/**
 * @author Oleksandr Palonnyi
 * The backend has no count-only request: `total` comes back only with a page of
 * rows, when `fields` asks for it (WAIP-158). `total` counts every member that
 * matches `q`, not the rows on the page. Here `q` is empty, so it counts all
 * members. The request asks for a one-row page only to keep the reply small,
 * and the row itself is not used.
 * [WS-127](https://webitel.atlassian.net/browse/WS-127) [NWS][FE] US_12.06. Дзвінки. Індикатори у вкладках
 */
const COUNT_ONLY_PAGE_SIZE = 1;

/**
 * @author Oleksandr Palonnyi
 * `undefined` rather than 0 when there is no agent session or the reply has no
 * `total`: nothing was counted, and 0 would read as an empty queue.
 * KNOWN-ISSUE(KI-70, WS-127): whether the backend caps the count is not known.
 * [WS-127](https://webitel.atlassian.net/browse/WS-127) [NWS][FE] US_12.06. Дзвінки. Індикатори у вкладках
 */
export async function getOfflineMembersTotal(): Promise<number | undefined> {
	const { agent } = useWebSocketClient();

	if (!agent.value) return undefined;

	const { total } = await agent.value.offlineMembers(
		'',
		1,
		COUNT_ONLY_PAGE_SIZE,
		'',
		[
			TOTAL_FIELD,
		],
	);

	return total;
}
