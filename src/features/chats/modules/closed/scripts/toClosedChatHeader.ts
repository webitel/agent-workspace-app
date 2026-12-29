import { findClientContact } from '../../../scripts/findClientContact';
import { type ChatHeader, toChatHeader } from '../../../scripts/toChatHeader';
import type { ILeftThread } from '../../../types/ChatSession.types';

/**
 * What a closed chat's top bar shows. The name follows the active chat's
 * (readable messenger username, else name, else phone), read off the thread's
 * client; the queue is the one the agent received the thread through, when the
 * backend knows it.
 */
export function toClosedChatHeader(thread: ILeftThread): ChatHeader {
	return toChatHeader({
		client: findClientContact(thread.members),
		queueName: thread.queue?.name,
	});
}
