import { WebitelImApiGatewayV1ThreadRole } from '@webitel/api-services/gen/models';
import { eventBus } from '@webitel/ui-sdk/scripts';
import { acceptHMRUpdate, defineStore } from 'pinia';

import i18n from '../../../../../app/locale/i18n';
import { threadsService } from '../../../api/chatSdk';
import { WEBITEL_ISSUER } from '../../../scripts/findSelfMemberId';
import { useChatsStore } from '../../../store/chats';
import type { TransferBotRow } from '../types/ChatTransfer.types';

/**
 * Transfers of a chat's thread, kept apart from the chats store, which keeps
 * to the task feed and the windows. It stores nothing. After a transfer the
 * chat is no longer the agent's, and the backend does not end the agent's
 * task, so it is ended here (WS-48)
 */
export const useChatTransfersStore = defineStore('chats/transfers', () => {
	const chatsStore = useChatsStore();

	// the transfer has already gone through and cannot be undone or repeated,
	// so a failed end is only reported, as the End chat button does
	async function endTransferredChat(threadId: string): Promise<void> {
		const task = chatsStore.getTaskByThreadId(threadId);
		if (!task) return;
		// KNOWN-ISSUE(KI-31, WS-47): the backend does not end the task on
		// transfer, so the app ends it here
		try {
			await chatsStore.endChat(task);
		} catch (err) {
			eventBus.$emit('notification', {
				type: 'error',
				text: err instanceof Error ? err.message : String(err),
			});
		}
	}

	// a failure is reported here, not thrown, so the popup that asked stays
	// open with the row the agent picked
	async function sendTransferRequest(
		threadId: string,
		request: () => Promise<unknown>,
	): Promise<boolean> {
		try {
			await request();
		} catch {
			eventBus.$emit('notification', {
				type: 'error',
				text: i18n.global.t('error.chats.transferFailed'),
			});
			return false;
		}
		await endTransferredChat(threadId);
		return true;
	}

	// an agent is a webitel user, so the thread goes to the user's own
	// contact: issuer `webitel`, subject the user id (WS-47)
	// KNOWN-ISSUE(KI-28, WS-48): підтвердити в BE role ROLE_MEMBER і sub = id користувача (не агента) для ThreadManagement_Transfer
	function transferToAgent(threadId: string, userId: string): Promise<boolean> {
		return sendTransferRequest(threadId, () =>
			threadsService.transfer(threadId, {
				contact: {
					iss: WEBITEL_ISSUER,
					sub: userId,
				},
				role: WebitelImApiGatewayV1ThreadRole.RoleMember,
			}),
		);
	}

	// a bot joins the thread as a member, not through a transfer (WS-47);
	// the agent's chat is ended afterwards, as after a transfer to an agent
	// KNOWN-ISSUE(KI-27, WS-48): уточнити в BE тіло AddMember для бота (role, iss) і чи агент має сам вийти з thread після додавання бота; скрін з коментаря WS-47 не видно
	function transferToBot(
		threadId: string,
		bot: TransferBotRow,
	): Promise<boolean> {
		return sendTransferRequest(threadId, () =>
			threadsService.addMember(threadId, {
				contact: {
					iss: bot.iss,
					sub: bot.sub,
				},
				role: WebitelImApiGatewayV1ThreadRole.RoleMember,
			}),
		);
	}

	return {
		transferToAgent,
		transferToBot,
	};
});

if (import.meta.hot) {
	import.meta.hot.accept(
		acceptHMRUpdate(useChatTransfersStore, import.meta.hot),
	);
}
