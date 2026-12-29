import { describe, expect, it } from 'vitest';

import { toChatPreview } from '../toChatPreview';

const account = {
	contact: {
		sub: '42',
		iss: 'webitel',
	},
};

// the snapshot a task carries from distribution: text and members that may
// already be out of date, and which the preview must not read
const buildTask = (overrides: Record<string, unknown> = {}) =>
	({
		displayName: 'John Smith',
		displayNumber: '@john',
		queue: {
			id: 1,
			name: 'Support',
		},
		thread: {
			id: 't1',
			lastMsg: 'text from distribution',
			members: [
				{
					id: 'member-client',
					contact: {
						sub: 'client-1',
						iss: 'telegram',
					},
				},
			],
		},
		...overrides,
	}) as never;

// the client as the read of the listed chats gives it
const client = {
	name: 'John Smith',
	username: 'john',
	sub: '592951161',
	type: 'telegram',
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
	// AC_03.01.01: the list reads the same as the top bar after opening
	it('names the chat the way its header does', () => {
		const preview = toChatPreview({
			task: buildTask(),
			client,
			lastMessage: buildLastMessage(),
			account,
		});

		expect(preview.name).toBe('john');
		expect(preview.queueName).toBe('Support');
	});

	// WS-239: the task's displayNumber is the client's id in the messenger
	it('does not name the chat by the task', () => {
		const preview = toChatPreview({
			task: buildTask(),
			lastMessage: buildLastMessage(),
			account,
		});

		expect(preview.name).toBeUndefined();
		expect(preview.queueName).toBe('Support');
	});

	it('falls back to the client name when the username is their id', () => {
		const preview = toChatPreview({
			task: buildTask(),
			client: {
				...client,
				username: client.sub,
			},
			lastMessage: buildLastMessage(),
			account,
		});

		expect(preview.name).toBe('John Smith');
	});

	it('takes text, time and sender from the last message', () => {
		expect(
			toChatPreview({
				task: buildTask(),
				client,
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
					task: buildTask(),
					client,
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
					task: buildTask(),
					client,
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

		// the snapshot's member list is not consulted: at distribution the agent
		// is not a member yet, and the message names its sender anyway
		it('does not need the agent to be among the task thread members', () => {
			expect(
				toChatPreview({
					task: buildTask(),
					client,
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

		// without the account the agent cannot be recognised; saying "client"
		// would be wrong for half the messages
		it('does not guess before the account loads', () => {
			expect(
				toChatPreview({
					task: buildTask(),
					client,
					lastMessage: buildLastMessage(),
					account: null,
				}).lastMessage?.sender,
			).toBeUndefined();
		});

		it('does not guess when the message names no sender', () => {
			expect(
				toChatPreview({
					task: buildTask(),
					client,
					lastMessage: buildLastMessage({
						senderContact: undefined,
					}),
					account,
				}).lastMessage?.sender,
			).toBeUndefined();
		});
	});

	// the task's text is a snapshot from distribution and nothing refreshes it,
	// so it is not shown, not even until the first read answers
	describe('before the last message is known', () => {
		it('shows no message, though the task carries text', () => {
			expect(
				toChatPreview({
					task: buildTask(),
					client,
					account,
				}).lastMessage,
			).toBeUndefined();
		});

		it('still names the chat', () => {
			const preview = toChatPreview({
				task: buildTask(),
				client,
				account,
			});

			expect(preview.name).toBe('john');
			expect(preview.queueName).toBe('Support');
		});
	});

	it('does not put the task text on a newer message that has no body', () => {
		const preview = toChatPreview({
			task: buildTask(),
			client,
			lastMessage: buildLastMessage({
				body: undefined,
			}),
			account,
		});

		expect(preview.lastMessage?.body).toBeUndefined();
		expect(preview.lastMessage?.at).toBe(1760000000000);
		expect(preview.lastMessage?.sender).toBe('client');
	});

	it('tolerates a task with no thread', () => {
		expect(
			toChatPreview({
				task: buildTask({
					thread: undefined,
				}),
				account,
			}).lastMessage,
		).toBeUndefined();
	});
});
