import { describe, expect, it } from 'vitest';

import { toChatPreview } from '../toChatPreview';

const account = {
	contact: {
		sub: '42',
		iss: 'webitel',
	},
};

const header = {
	name: 'john',
	queueName: 'Support',
};

const buildLastMessage = (overrides: Record<string, unknown> = {}) => ({
	id: 'm1',
	body: 'message text',
	at: 1760000000000,
	senderContact: {
		sub: 'client-1',
		iss: 'telegram',
	},
	...overrides,
});

describe('toChatPreview', () => {
	it('shows the client and the queue of the thread', () => {
		const preview = toChatPreview({
			header,
			lastMessage: buildLastMessage(),
			account,
		});

		expect(preview.name).toBe('john');
		expect(preview.queueName).toBe('Support');
	});

	it('takes text, time and sender from the last message', () => {
		expect(
			toChatPreview({
				header,
				lastMessage: buildLastMessage(),
				account,
			}).lastMessage,
		).toEqual({
			body: 'message text',
			at: 1760000000000,
			sender: 'client',
		});
	});

	describe('who wrote the last message', () => {
		it("marks the agent's own message as theirs", () => {
			expect(
				toChatPreview({
					header,
					lastMessage: buildLastMessage({
						senderContact: {
							sub: '42',
							iss: 'webitel',
						},
					}),
					account,
				}).lastMessage?.sender,
			).toBe('agent');
		});

		// a bot or another operator is not the agent
		it('treats any other contact as not the agent', () => {
			expect(
				toChatPreview({
					header,
					lastMessage: buildLastMessage({
						senderContact: {
							sub: '7',
							iss: 'webitel',
						},
					}),
					account,
				}).lastMessage?.sender,
			).toBe('client');
		});

		// without the account the agent cannot be recognised; saying "client"
		// would be wrong for half the messages
		it('does not guess before the account loads', () => {
			expect(
				toChatPreview({
					header,
					lastMessage: buildLastMessage(),
					account: null,
				}).lastMessage?.sender,
			).toBeUndefined();
		});

		it('does not guess when the message names no sender', () => {
			expect(
				toChatPreview({
					header,
					lastMessage: buildLastMessage({
						senderContact: undefined,
					}),
					account,
				}).lastMessage?.sender,
			).toBeUndefined();
		});
	});

	describe('before the last message is known', () => {
		it('shows no message', () => {
			expect(
				toChatPreview({
					header,
					account,
				}).lastMessage,
			).toBeUndefined();
		});

		it('still names the chat', () => {
			const preview = toChatPreview({
				header,
				account,
			});

			expect(preview.name).toBe('john');
			expect(preview.queueName).toBe('Support');
		});
	});

	it('shows the time and the sender of a message that has no body', () => {
		const preview = toChatPreview({
			header,
			lastMessage: buildLastMessage({
				body: undefined,
			}),
			account,
		});

		expect(preview.lastMessage?.body).toBeUndefined();
		expect(preview.lastMessage?.at).toBe(1760000000000);
		expect(preview.lastMessage?.sender).toBe('client');
	});
});
