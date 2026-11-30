import { WebitelImApiGatewayV1ThreadRole } from '@webitel/api-services/gen/models';
import { eventBus } from '@webitel/ui-sdk/scripts';
import { acceptHMRUpdate, defineStore } from 'pinia';

import i18n from '../../../../../app/locale/i18n';
import { threadsService } from '../../../api/chatSdk';
import { WEBITEL_ISSUER } from '../../../scripts/findSelfMemberId';
import type { TransferBotRow } from '../types/ChatTransfer.types';

/**
 * Transfers of a chat's thread, kept apart from the chats store, which keeps
 * to the task feed and the windows. It stores nothing. What becomes of the
 * agent's task after a transfer is left to the backend (ADR-0031)
 */
// TODO WS-48-A1: уточнити в BE, чи бекенд сам закриває task агента (або запускає post-processing) після переводу, чи FE має викликати Task.close()
export const useChatTransfersStore = defineStore('chats/transfers', () => {
	// a failure is reported here, not thrown, so the popup that asked stays
	// open with the row the agent picked
	async function sendTransferRequest(
		request: () => Promise<unknown>,
	): Promise<boolean> {
		try {
			await request();
			return true;
		} catch {
			eventBus.$emit('notification', {
				type: 'error',
				text: i18n.global.t('error.chats.transferFailed'),
			});
			return false;
		}
	}

	// an agent is a webitel user, so the thread goes to the user's own
	// contact: issuer `webitel`, subject the user id (WS-47)
	// TODO WS-48-A3: підтвердити в BE role ROLE_MEMBER і sub = id користувача (не агента) для ThreadManagement_Transfer
	function transferToAgent(threadId: string, userId: string): Promise<boolean> {
		return sendTransferRequest(() =>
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
	// the agent stays a member of the thread
	// TODO WS-48-A2: уточнити в BE тіло AddMember для бота (role, iss) і чи агент має сам вийти з thread після додавання бота; скрін з коментаря WS-47 не видно
	function transferToBot(
		threadId: string,
		bot: TransferBotRow,
	): Promise<boolean> {
		return sendTransferRequest(() =>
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
