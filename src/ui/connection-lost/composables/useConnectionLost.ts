import { ref, watch } from 'vue';

import { useWebSocketClient } from '../../../app/api/socket/composables/useWebSocketClient';
import { WebSocketClientEvent } from '../../../app/api/socket/enums/WebSocketClientEvent.enum';
import { WebSocketConnectionState } from '../../../app/api/socket/enums/WebSocketConnectionState.enum';

/**
 * Whether the agent should be told that the socket is down. As in
 * cc-workspaces, a popup the agent closed comes back when the next attempt to
 * reconnect fails, and goes by itself once the connection is back.
 */
export function useConnectionLost() {
	const { state, on: onWebSocketEvent } = useWebSocketClient();

	const isShown = ref(false);

	watch(
		state,
		(value) => {
			isShown.value = value === WebSocketConnectionState.Reconnecting;
		},
		{
			immediate: true,
		},
	);

	onWebSocketEvent(WebSocketClientEvent.ReconnectFailed, () => {
		isShown.value = true;
	});

	function close() {
		isShown.value = false;
	}

	return {
		isShown,
		close,
	};
}
