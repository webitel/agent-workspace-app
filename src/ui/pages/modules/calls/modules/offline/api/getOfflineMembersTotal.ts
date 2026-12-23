import { useWebSocketClient } from '../../../../../../../app/api/socket/composables/useWebSocketClient';

const TOTAL_FIELD = 'total';

/**
 * @author Oleksandr Palonnyi
 * The backend counts the members only when `fields` asks for `total` (WAIP-158),
 * and counts them under the same `q` as the page, so the count is read on its
 * own, without the table's search. One row is the smallest page it serves: the
 * rows themselves are not used.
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
