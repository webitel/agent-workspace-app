import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const transferMock = vi.fn();
const addMemberMock = vi.fn();
const emitMock = vi.fn();

vi.mock('../../../../api/chatSdk', () => ({
	threadsService: {
		transfer: (...args: unknown[]) => transferMock(...args),
		addMember: (...args: unknown[]) => addMemberMock(...args),
	},
}));

vi.mock('@webitel/ui-sdk/scripts', async (importOriginal) => ({
	...(await importOriginal<object>()),
	eventBus: {
		$emit: (...args: unknown[]) => emitMock(...args),
	},
}));

vi.mock('../../../../../../app/locale/i18n', () => ({
	default: {
		global: {
			t: (key: string) => key,
		},
	},
}));

import { useChatTransfersStore } from '../chat-transfers';

const bot = {
	id: 'c-1',
	name: 'Support bot',
	description: '',
	iss: 'bot-issuer',
	sub: 'bot-1',
};

describe('useChatTransfersStore', () => {
	beforeEach(() => {
		setActivePinia(createPinia());
		transferMock.mockReset();
		transferMock.mockResolvedValue({});
		addMemberMock.mockReset();
		addMemberMock.mockResolvedValue({});
		emitMock.mockClear();
	});

	it("transfers the thread to the agent's user contact", async () => {
		const isAccepted = await useChatTransfersStore().transferToAgent(
			'thread-1',
			'42',
		);

		expect(isAccepted).toBe(true);
		expect(transferMock).toHaveBeenCalledWith('thread-1', {
			contact: {
				iss: 'webitel',
				sub: '42',
			},
			role: 'ROLE_MEMBER',
		});
	});

	it('adds the bot to the thread as a member', async () => {
		const isAccepted = await useChatTransfersStore().transferToBot(
			'thread-1',
			bot,
		);

		expect(isAccepted).toBe(true);
		expect(addMemberMock).toHaveBeenCalledWith('thread-1', {
			contact: {
				iss: 'bot-issuer',
				sub: 'bot-1',
			},
			role: 'ROLE_MEMBER',
		});
		expect(transferMock).not.toHaveBeenCalled();
	});

	it('reports a refused transfer instead of throwing', async () => {
		transferMock.mockRejectedValue(new Error('forbidden'));

		const isAccepted = await useChatTransfersStore().transferToAgent(
			'thread-1',
			'42',
		);

		expect(isAccepted).toBe(false);
		expect(emitMock).toHaveBeenCalledWith('notification', {
			type: 'error',
			text: 'error.chats.transferFailed',
		});
	});

	it('reports a refused bot transfer the same way', async () => {
		addMemberMock.mockRejectedValue(new Error('forbidden'));

		await expect(
			useChatTransfersStore().transferToBot('thread-1', bot),
		).resolves.toBe(false);
		expect(emitMock).toHaveBeenCalledWith('notification', {
			type: 'error',
			text: 'error.chats.transferFailed',
		});
	});
});
