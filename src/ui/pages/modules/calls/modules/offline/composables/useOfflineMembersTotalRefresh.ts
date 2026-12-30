import { type Ref, watch } from 'vue';
import { useWebSocketClient } from '../../../../../../../app/api/socket/composables/useWebSocketClient';
import { useOfflineMembersTotalStore } from '../store/offline-members-total';

/**
 * @author Oleksandr Palonnyi
 * Every moment the Calls page reads the Offline tab's count, kept in one place.
 * The read after a call to a member is the Offline table's own.
 * [WS-127](https://webitel.atlassian.net/browse/WS-127) [NWS][FE] US_12.06. Дзвінки. Індикатори у вкладках
 */
export function useOfflineMembersTotalRefresh(
	isOfflineTabOpen: Readonly<Ref<boolean>>,
): void {
	const { agent } = useWebSocketClient();
	const offlineMembersTotalStore = useOfflineMembersTotalStore();

	/**
	 * @author Oleksandr Palonnyi
	 * The count is the current agent's: the session may load after the page or
	 * change on re-login. Keyed on the agent id, since the SDK sets the agent
	 * twice while a session loads (raw, then made reactive). Without a session
	 * the read clears the count, so no other agent's count is left showing.
	 * [WS-127](https://webitel.atlassian.net/browse/WS-127) [NWS][FE] US_12.06. Дзвінки. Індикатори у вкладках
	 */
	watch(
		() => agent.value?.agentId,
		() => offlineMembersTotalStore.loadOfflineMembersTotal(),
		{
			immediate: true,
		},
	);

	/**
	 * @author Oleksandr Palonnyi
	 * The Offline table mounts again and re-reads its list each time its tab
	 * opens, so the count is read with it, or a fresh list could sit beside an
	 * old count. Not immediate: on a page opened straight on Offline the agent id
	 * watcher has already read it. Leaving the tab reads nothing.
	 * [WS-127](https://webitel.atlassian.net/browse/WS-127) [NWS][FE] US_12.06. Дзвінки. Індикатори у вкладках
	 */
	watch(isOfflineTabOpen, (isOpen) => {
		if (isOpen) offlineMembersTotalStore.loadOfflineMembersTotal();
	});
}
