import type { ILeftThread } from '../types/ChatSession.types';
import { findClientContact } from './findClientContact';
import { type ChatHeader, toChatHeader } from './toChatHeader';

/**
 * Who a chat is with and its queue, read off the thread: for a closed chat's top
 * bar and an item of the chat list. The name follows the active chat's (readable
 * messenger username, else name, else phone); the queue is there when the backend
 * knows it.
 */
export function toThreadHeader(
	thread: Partial<Pick<ILeftThread, 'members' | 'queue'>>,
): ChatHeader {
	return toChatHeader({
		client: findClientContact(thread.members),
		queueName: thread.queue?.name,
	});
}
