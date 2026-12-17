import type { ChatMessage } from '../../../types/ChatSession.types';
import type { LastMessage } from '../types/ChatPreview.types';

/**
 * Maps a chat-web-sdk message onto the preview's last message. A deleted
 * message keeps its place as the newest but has no body; a system notice (a
 * member joined, the chat was transferred) has none either, and no sender.
 */
export function toLastMessage(message: ChatMessage): LastMessage {
	const sender = message.sender?.contact;

	return {
		id: message.id,
		body: (!message.deleted && message.body) || undefined,
		at: message.createdAt > 0 ? message.createdAt : undefined,
		senderContact: sender?.sub
			? {
					sub: sender.sub,
					iss: sender.iss,
				}
			: undefined,
	};
}
