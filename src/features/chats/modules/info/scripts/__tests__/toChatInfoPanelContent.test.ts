import { describe, expect, it } from 'vitest';
import type { Task } from 'webitel-sdk';

import { ChatChannelType } from '../../../../enums/ChatChannelType.enum';
import type { IThread } from '../../../../types/ChatSession.types';
import { toChatInfoPanelContent } from '../toChatInfoPanelContent';

const CREATED_AT = 1_700_000_000_000;
const BRIDGED_AT = CREATED_AT + 20_000;

// Members as the thread read over REST has them: each wraps its contact.
const agent = {
	contact: {
		iss: 'webitel',
		type: 'webitel',
		name: 'Agent',
		username: 'agent',
	},
};

const bot = {
	contact: {
		iss: 'bot',
		type: 'bot',
		isBot: true,
		name: 'Support bot',
	},
};

const buildClient = (overrides: Record<string, unknown> = {}) => ({
	contact: {
		iss: 'whatsapp',
		type: 'whatsapp',
		username: '12023417842',
		phone: '+12023417842',
		...overrides,
	},
});

const buildThread = (overrides: Record<string, unknown> = {}): IThread =>
	({
		id: 'thread-1',
		channel: {
			type: ChatChannelType.ThreadChannelTypeWhatsapp,
			name: 'WA gateway',
			address: '+18005550192',
		},
		members: [
			buildClient(),
			bot,
			agent,
		],
		...overrides,
	}) as unknown as IThread;

// The task carries the queue and the times. Its thread preview's channel has no
// address and its members no contacts, as the call-center pushes it.
const buildTask = (overrides: Record<string, unknown> = {}): Task =>
	({
		queue: {
			id: 1,
			name: 'Support',
		},
		createdAt: CREATED_AT,
		bridgedAt: BRIDGED_AT,
		communication: {
			thread: {
				id: 'thread-1',
				members: [
					{
						iss: 'whatsapp',
						type: 'whatsapp',
						name: 'Emily',
						sub: '12023417842',
					},
				],
			},
		},
		...overrides,
	}) as unknown as Task;

describe('toChatInfoPanelContent', () => {
	it('maps a chat from its task and its thread', () => {
		expect(
			toChatInfoPanelContent({
				task: buildTask(),
				thread: buildThread(),
			}),
		).toEqual({
			channelType: ChatChannelType.ThreadChannelTypeWhatsapp,
			channel: '+18005550192',
			from: '+12023417842',
			queueName: 'Support',
			acceptedAt: BRIDGED_AT,
		});
	});

	it('has no channel and no client until the session has read the thread', () => {
		expect(
			toChatInfoPanelContent({
				task: buildTask(),
				thread: null,
			}),
		).toEqual({
			channelType: undefined,
			channel: undefined,
			from: undefined,
			queueName: 'Support',
			acceptedAt: BRIDGED_AT,
		});
	});

	it("shows the channel's name when it has no address", () => {
		const content = toChatInfoPanelContent({
			task: buildTask(),
			thread: buildThread({
				channel: {
					type: ChatChannelType.ThreadChannelTypeWidget,
					name: 'Site widget',
				},
			}),
		});

		expect(content.channel).toBe('Site widget');
	});

	it('shows the username when the client has no phone', () => {
		const content = toChatInfoPanelContent({
			task: buildTask(),
			thread: buildThread({
				members: [
					buildClient({
						iss: 'telegram',
						type: 'telegram_bot',
						username: 'emily_j',
						phone: undefined,
					}),
				],
			}),
		});

		expect(content.from).toBe('emily_j');
	});

	it("shows a Facebook client's name, never their username, which is their PSID", () => {
		const content = toChatInfoPanelContent({
			task: buildTask(),
			thread: buildThread({
				channel: undefined,
				members: [
					buildClient({
						iss: 'facebook',
						type: 'facebook',
						name: 'Emily Johnson',
						username: '24872913746',
						phone: undefined,
					}),
				],
			}),
		});

		expect(content.from).toBe('Emily Johnson');
	});

	it("shows a WhatsApp client's name, never their username, which is their number", () => {
		const content = toChatInfoPanelContent({
			task: buildTask(),
			thread: buildThread({
				channel: undefined,
				members: [
					buildClient({
						name: 'Emily Johnson',
						phone: undefined,
					}),
				],
			}),
		});

		expect(content.from).toBe('Emily Johnson');
	});

	it('shows the name when the username only repeats the client id, as a Telegram account without a @username has it', () => {
		const content = toChatInfoPanelContent({
			task: buildTask(),
			thread: buildThread({
				members: [
					buildClient({
						iss: 'telegram_bot',
						type: 'telegram_bot',
						name: 'Полина Сухорукова',
						username: '1707076147',
						sub: '1707076147',
						phone: undefined,
					}),
				],
			}),
		});

		expect(content.from).toBe('Полина Сухорукова');
	});

	it('has no From when the client has no phone, no readable username and no name', () => {
		const content = toChatInfoPanelContent({
			task: buildTask(),
			thread: buildThread({
				members: [
					buildClient({
						iss: 'facebook',
						type: 'facebook',
						username: '24872913746',
						phone: undefined,
					}),
				],
			}),
		});

		expect(content.from).toBeUndefined();
	});

	it('does not take an agent or a bot for the client', () => {
		const content = toChatInfoPanelContent({
			task: buildTask(),
			thread: buildThread({
				members: [
					agent,
					bot,
				],
			}),
		});

		expect(content.from).toBeUndefined();
	});

	it('hides the queue a transfer names', () => {
		const content = toChatInfoPanelContent({
			task: buildTask({
				queue: {
					id: 0,
					name: 'transfer',
				},
			}),
			thread: buildThread(),
		});

		expect(content.queueName).toBeUndefined();
	});

	it('has no accepted time while the chat is an offer', () => {
		const content = toChatInfoPanelContent({
			task: buildTask({
				bridgedAt: 0,
			}),
			thread: buildThread(),
		});

		expect(content.acceptedAt).toBeUndefined();
	});

	it('leaves out what the chat has no value for', () => {
		expect(
			toChatInfoPanelContent({
				task: buildTask({
					queue: undefined,
					createdAt: 0,
					bridgedAt: 0,
				}),
				thread: buildThread({
					channel: undefined,
					members: [],
				}),
			}),
		).toEqual({
			channelType: undefined,
			channel: undefined,
			from: undefined,
			queueName: undefined,
			acceptedAt: undefined,
		});
	});
});
