import { onBeforeLogout, onRemoteLogout } from '@webitel/ui-sdk/scripts';

import { useChatsSocket } from '../../features/chats/composables/useChatsSocket';
import { useWebSocketClient } from '../api/socket/composables/useWebSocketClient';

export function closeSocketsOnLogout(): void {
	const { disconnect: disconnectChatsSocket } = useChatsSocket();
	const { destroyClient } = useWebSocketClient();

	const closeSockets = async () => {
		disconnectChatsSocket();
		await destroyClient();
	};

	onBeforeLogout(closeSockets);
	onRemoteLogout(closeSockets);
}
