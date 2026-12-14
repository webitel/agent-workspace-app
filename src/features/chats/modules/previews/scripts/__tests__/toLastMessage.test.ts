import { describe, expect, it } from 'vitest';

import { toLastMessage } from '../toLastMessage';

const buildMessage = (overrides: Record<string, unknown> = {}) =>
	({
		id: 'm1',
		body: 'hello',
		threadId: 't1',
		type: 'text',
		createdAt: 1760000000000,
		sender: {
			id: 'member-client',
			contact: {
				sub: 'client-1',
				iss: 'telegram',
			},
		},
		...overrides,
	}) as never;

describe('toLastMessage', () => {
	it('keeps the text, the time and who sent it', () => {
		expect(toLastMessage(buildMessage())).toEqual({
			id: 'm1',
			body: 'hello',
			at: 1760000000000,
			senderContact: {
				sub: 'client-1',
				iss: 'telegram',
			},
		});
	});

	// a system notice is nobody's message: it must not replace the real last one
	it('shows a system notice without text or sender', () => {
		const lastMessage = toLastMessage(
			buildMessage({
				type: 'system',
				body: '',
				sender: undefined,
				system: {
					memberJoined: {},
				},
			}),
		);

		expect(lastMessage.body).toBeUndefined();
		expect(lastMessage.senderContact).toBeUndefined();
	});

	it('keeps a deleted message in place, without a body', () => {
		const lastMessage = toLastMessage(
			buildMessage({
				body: '',
				deleted: true,
			}),
		);

		expect(lastMessage.id).toBe('m1');
		expect(lastMessage.body).toBeUndefined();
	});

	// chat-web-sdk gives 0 when the message carried no time
	it('drops a missing timestamp', () => {
		expect(
			toLastMessage(
				buildMessage({
					createdAt: 0,
				}),
			)?.at,
		).toBeUndefined();
	});

	it('shows no text for a deleted message, even if it still carries some', () => {
		expect(
			toLastMessage(
				buildMessage({
					deleted: true,
				}),
			)?.body,
		).toBeUndefined();
	});

	it.each([
		[
			'no sender',
			undefined,
		],
		[
			'a sender without a contact',
			{
				id: 'member-x',
			},
		],
	])('tolerates a message with %s', (_label, sender) => {
		expect(
			toLastMessage(
				buildMessage({
					sender,
				}),
			)?.senderContact,
		).toBeUndefined();
	});
});
