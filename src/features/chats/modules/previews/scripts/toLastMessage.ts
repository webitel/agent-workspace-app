import type { ChatMessage } from '../../../types/ChatSession.types';
import type { LastMessage } from '../types/ChatPreview.types';

/**
 * Maps a chat-web-sdk message onto the preview's last message, or `undefined`
 * when it is not part of the conversation.
 *
 * System notices (a member joined, the chat was transferred) carry no text and
 * no one wrote them, so letting one become the last message would blank the
 * row's text and flip its sender colour on housekeeping.
 *
 * A deleted message keeps its place as the newest message but has no body.
 */
export function toLastMessage(message: ChatMessage): LastMessage | undefined {
	if (message.type === 'system' || message.system) return undefined;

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
