import { describe, expect, it } from 'vitest';

import { withSelfMember } from '../withSelfMember';

const agent = {
	id: 'm-agent',
	contact: {
		sub: '42',
		iss: 'webitel',
	},
};
const colleague = {
	id: 'm-colleague',
	contact: {
		sub: '7',
		iss: 'webitel',
	},
};

const threadOf = (members?: object[]) =>
	({
		id: 't1',
		members,
	}) as never;

const messagesFrom = (...senders: object[]) =>
	senders.map((sender, index) => ({
		id: `msg-${index}`,
		sender,
	})) as never;

const account = {
	contact: agent.contact,
};

describe('withSelfMember', () => {
	it('adds the operator who wrote in the chat but is not a member', () => {
		const thread = withSelfMember({
			thread: threadOf([
				colleague,
			]),
			messages: messagesFrom(colleague, agent),
			account,
		});

		expect(thread?.members).toEqual([
			colleague,
			agent,
		]);
	});

	it('knows the operator by their user id while the account is unknown', () => {
		const thread = withSelfMember({
			thread: threadOf([
				colleague,
			]),
			messages: messagesFrom(agent),
			account: null,
			webitelUserId: '42',
		});

		expect(thread?.members).toEqual([
			colleague,
			agent,
		]);
	});

	it.each([
		{
			when: 'the operator is a member already',
			members: [
				colleague,
				agent,
			],
			senders: [
				{
					...agent,
					id: 'm-agent-before',
				},
			],
		},
		{
			when: 'the operator has written nothing',
			members: [
				colleague,
			],
			senders: [
				colleague,
			],
		},
		// adding one would turn a chat with unknown members into an internal one
		{
			when: 'the members are not known',
			members: undefined,
			senders: [
				agent,
			],
		},
	])('leaves the thread as it is when $when', ({ members, senders }) => {
		const thread = threadOf(members);

		expect(
			withSelfMember({
				thread,
				messages: messagesFrom(...senders),
				account,
			}),
		).toBe(thread);
	});
});
