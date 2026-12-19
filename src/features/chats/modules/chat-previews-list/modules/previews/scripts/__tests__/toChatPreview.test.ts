import { describe, expect, it } from 'vitest';

import { ChatChannelType } from '../../../../../../enums/ChatChannelType.enum';
import { toChatPreview } from '../toChatPreview';

const account = {
	contact: {
		sub: '42',
		iss: 'webitel',
	},
};

const CLIENT = {
	id: 'member-client',
	contact: {
		sub: 'client-1',
		iss: 'telegram',
		name: 'John Smith',
		username: 'john',
	},
};

const AGENT = {
	id: 'member-agent',
	contact: {
		sub: '42',
		iss: 'webitel',
		name: 'Agent Smith',
	},
};

// a chat-web-sdk message, as the thread preview holds its newest one
const buildMessage = (overrides: Record<string, unknown> = {}) => ({
	id: 'm1',
	threadId: 't1',
	type: 'text',
	body: 'message text',
	createdAt: 1760000000000,
	sender: CLIENT,
	...overrides,
});

// a chat-web-sdk thread preview: the row's one source
const buildThreadPreview = (overrides: Record<string, unknown> = {}) =>
	({
		threadId: 't1',
		members: [
			AGENT,
			CLIENT,
		],
		channel: {
			name: 'Support bot',
			type: ChatChannelType.ThreadChannelTypeTelegramBot,
		},
		queue: {
			id: '7',
			name: 'Support',
		},
		lastMessage: buildMessage(),
		unreadCount: 0,
		...overrides,
	}) as never;

describe('toChatPreview', () => {
	describe('who the client is', () => {
		it('names the client by their messenger username', () => {
			expect(toChatPreview(buildThreadPreview(), account).name).toBe('john');
		});

		it('falls back to their name when they have no username', () => {
			const preview = toChatPreview(
				buildThreadPreview({
					members: [
						{
							...CLIENT,
							contact: {
								...CLIENT.contact,
								username: undefined,
							},
						},
					],
				}),
				account,
			);

			expect(preview.name).toBe('John Smith');
		});

		// WhatsApp's username is the bare phone number, not for people to read
		it('falls back to their name when the username is not for people to read', () => {
			const preview = toChatPreview(
				buildThreadPreview({
					members: [
						{
							...CLIENT,
							contact: {
								...CLIENT.contact,
								username: '380501234567',
								type: 'whatsapp',
							},
						},
					],
				}),
				account,
			);

			expect(preview.name).toBe('John Smith');
		});

		// the agent and a bot are members too, but never the client
		it('names no one in a thread without a client', () => {
			const preview = toChatPreview(
				buildThreadPreview({
					members: [
						AGENT,
					],
				}),
				account,
			);

			expect(preview.name).toBeUndefined();
		});
	});

	describe('the chat channel', () => {
		it('shows the gateway name with the type that picks its logo', () => {
			expect(toChatPreview(buildThreadPreview(), account).channel).toEqual({
				name: 'Support bot',
				type: ChatChannelType.ThreadChannelTypeTelegramBot,
			});
		});

		it('takes the short form of the type too', () => {
			const preview = toChatPreview(
				buildThreadPreview({
					channel: {
						name: 'Sales',
						type: 'whatsapp',
					},
				}),
				account,
			);

			expect(preview.channel?.type).toBe(
				ChatChannelType.ThreadChannelTypeWhatsapp,
			);
		});

		it('shows the name alone for a type it does not know', () => {
			const preview = toChatPreview(
				buildThreadPreview({
					channel: {
						name: 'Sales',
						type: 'pigeon_post',
					},
				}),
				account,
			);

			expect(preview.channel).toEqual({
				name: 'Sales',
				type: undefined,
			});
		});

		// an internal chat comes through no gateway
		it('shows no channel for a thread without one', () => {
			const preview = toChatPreview(
				buildThreadPreview({
					channel: undefined,
				}),
				account,
			);

			expect(preview.channel).toBeUndefined();
		});
	});

	it('takes the queue from the thread', () => {
		expect(toChatPreview(buildThreadPreview(), account).queueName).toBe(
			'Support',
		);
	});

	it('takes text, time and sender from the last message', () => {
		expect(toChatPreview(buildThreadPreview(), account).lastMessage).toEqual({
			body: 'message text',
			at: 1760000000000,
			sender: 'client',
		});
	});

	describe('who wrote the last message', () => {
		it("marks the agent's own message as theirs", () => {
			expect(
				toChatPreview(
					buildThreadPreview({
						lastMessage: buildMessage({
							sender: AGENT,
						}),
					}),
					account,
				).lastMessage?.sender,
			).toBe('agent');
		});

		// a bot or another operator is not the agent
		it('treats any other contact as not the agent', () => {
			expect(
				toChatPreview(
					buildThreadPreview({
						lastMessage: buildMessage({
							sender: {
								id: 'member-colleague',
								contact: {
									sub: '7',
									iss: 'webitel',
								},
							},
						}),
					}),
					account,
				).lastMessage?.sender,
			).toBe('client');
		});

		// without the account the agent cannot be recognised; saying "client"
		// would be wrong for half the messages
		it('does not guess before the account loads', () => {
			expect(
				toChatPreview(buildThreadPreview(), null).lastMessage?.sender,
			).toBeUndefined();
		});

		it('does not guess when the message names no sender', () => {
			expect(
				toChatPreview(
					buildThreadPreview({
						lastMessage: buildMessage({
							sender: undefined,
						}),
					}),
					account,
				).lastMessage?.sender,
			).toBeUndefined();
		});
	});

	// the chat is listed before chat-web-sdk has read its thread
	it('shows nothing about a chat whose thread is not read yet', () => {
		expect(toChatPreview(undefined, account)).toEqual({
			name: undefined,
			channel: undefined,
			queueName: undefined,
			lastMessage: undefined,
		});
	});

	it('shows no message for a thread that has none', () => {
		expect(
			toChatPreview(
				buildThreadPreview({
					lastMessage: undefined,
				}),
				account,
			).lastMessage,
		).toBeUndefined();
	});

	it('keeps the time and sender of a newest message that has no text', () => {
		const preview = toChatPreview(
			buildThreadPreview({
				lastMessage: buildMessage({
					deleted: true,
				}),
			}),
			account,
		);

		expect(preview.lastMessage).toEqual({
			body: undefined,
			at: 1760000000000,
			sender: 'client',
		});
	});
});
