import type { ChatMessage } from '../../../../../types/ChatSession.types';
import type { LastMessage } from '../types/ChatPreview.types';

/**
 * Maps a chat-web-sdk message onto the preview's last message. A deleted
 * message keeps its place as the newest but has no body; a system notice (a
 * member joined, the chat was transferred) has none either, and no sender.
 */
export function toLastMessage(message: ChatMessage): LastMessage {
	// the backend writes a notice's own words into its body ("Member added"),
	// and its sender is whoever caused it (a bot, say): neither is a message
	// KNOWN-ISSUE(KI-1, DES-729): a notice row shows only its time until design
	// gives the row a system-notice variant
	const isNotice = message.type === 'system';
	const sender = isNotice ? undefined : message.sender?.contact;

	return {
		id: message.id,
		body: (!isNotice && !message.deleted && message.body) || undefined,
		at: message.createdAt > 0 ? message.createdAt : undefined,
		senderContact: sender?.sub
			? {
					sub: sender.sub,
					iss: sender.iss,
				}
			: undefined,
	};
}
