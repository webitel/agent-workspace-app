import type { ILeftThread } from '../types/ChatSession.types';
import { findClientContact } from './findClientContact';
import type { ChatHeader } from './toChatHeader';

/**
 * Who a chat is with and its queue, read off the thread: for a closed chat's top
 * bar and an item of the chat list. The name follows the active chat's (messenger
 * username, else name); the queue is there when the backend knows it.
 */
export function toThreadHeader(
	thread: Partial<Pick<ILeftThread, 'members' | 'queue'>>,
): ChatHeader {
	const client = findClientContact(thread.members);

	return {
		name: client?.username || client?.name || undefined,
		queueName: thread.queue?.name || undefined,
	};
}
