import type { AccountModel } from '@webitel/chat-web-sdk';

import type { ChatMessage, ThreadModel } from '../types/ChatSession.types';
import { findSelfMemberId, isOperatorContact } from './findSelfMemberId';

/**
 * The thread with the operator among its members. While a chat is only offered
 * to them they are not one yet, and ui-chats tells their earlier messages by
 * the thread's members alone, so the sender of one of those stands in. The same
 * thread when they are a member already, or have written nothing in it.
 */
export function withSelfMember({
	thread,
	messages,
	account,
	webitelUserId,
}: {
	thread: ThreadModel | null;
	messages: readonly ChatMessage[];
	account: AccountModel | null;
	webitelUserId?: string | number | null;
}): ThreadModel | null {
	// members not read are no sign that the operator is not one
	if (!thread?.members?.length) return thread;

	const isMember = findSelfMemberId({
		thread,
		account,
		webitelUserId,
	});
	if (isMember) return thread;

	const self = messages.find(({ sender }) =>
		isOperatorContact({
			contact: sender?.contact,
			account,
			webitelUserId,
		}),
	)?.sender;
	if (!self) return thread;

	return {
		...thread,
		members: [
			...thread.members,
			self,
		],
	};
}
