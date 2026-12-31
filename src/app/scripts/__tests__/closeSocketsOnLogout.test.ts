import { beforeEach, describe, expect, it, vi } from 'vitest';

const hooks = vi.hoisted(() => ({
	beforeLogout: vi.fn(),
	remoteLogout: vi.fn(),
	disconnectChats: vi.fn(),
	destroyClient: vi.fn(),
}));

vi.mock('@webitel/ui-sdk/scripts', () => ({
	onBeforeLogout: hooks.beforeLogout,
	onRemoteLogout: hooks.remoteLogout,
}));

vi.mock('../../../features/chats/composables/useChatsSocket', () => ({
	useChatsSocket: () => ({
		disconnect: hooks.disconnectChats,
	}),
}));

vi.mock('../../api/socket/composables/useWebSocketClient', () => ({
	useWebSocketClient: () => ({
		destroyClient: hooks.destroyClient,
	}),
}));

import { closeSocketsOnLogout } from '../closeSocketsOnLogout';

describe('closeSocketsOnLogout', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('closes nothing until a logout happens', () => {
		closeSocketsOnLogout();

		expect(hooks.disconnectChats).not.toHaveBeenCalled();
		expect(hooks.destroyClient).not.toHaveBeenCalled();
	});

	it.each([
		[
			'in this tab',
			hooks.beforeLogout,
		],
		[
			'in another tab',
			hooks.remoteLogout,
		],
	])('closes both sockets on logout %s', async (_, subscribe) => {
		closeSocketsOnLogout();

		await subscribe.mock.calls[0][0]();

		expect(hooks.disconnectChats).toHaveBeenCalledOnce();
		expect(hooks.destroyClient).toHaveBeenCalledOnce();
	});
});
