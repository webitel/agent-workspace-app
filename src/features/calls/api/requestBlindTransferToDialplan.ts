import { useWebSocketClient } from '../../../app/api/socket/composables/useWebSocketClient';

/**
 * @author Oleksandr Palonnyi
 * the SDK's Call has no method for a dialplan, so this is a raw request with
 * the action cc-workspaces sends. The backend reads `dialplan_id` as a number
 * and runs that dialplan's schema (ADR-0044)
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-274](https://webitel.atlassian.net/browse/WS-274)
 */
// KNOWN-ISSUE(KI-78, WS-274): unverified on a live call
export async function requestBlindTransferToDialplan(
	callId: string,
	dialplanId: number,
): Promise<void> {
	const { getClient } = useWebSocketClient();

	await getClient().request('call_bt_dialplan', {
		id: callId,
		dialplan_id: dialplanId,
	});
}
