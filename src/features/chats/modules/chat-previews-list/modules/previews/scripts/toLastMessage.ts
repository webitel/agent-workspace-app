import type { ChatMessage } from '../../../../../types/ChatSession.types';
import type { LastMessage } from '../types/ChatPreview.types';

/** The name of a message's only file. Several have no agreed text (WS-264). */
function fileName({ images = [], documents = [] }: ChatMessage) {
	const files = [
		...images,
		...documents,
	];
	return files.length === 1 ? files[0].name : undefined;
}

/**
 * Maps a chat-web-sdk message onto the preview's last message. A deleted
 * message keeps its place as the newest but has no body; a system notice (a
 * member joined, the chat was transferred) has none either, and no sender. A
 * file sent without a caption shows its name.
 */
export function toLastMessage(message: ChatMessage): LastMessage {
	// the backend writes a notice's own words into its body ("Member added"),
	// and its sender is whoever caused it (a bot, say): neither is a message
	const isNotice = message.type === 'system';
	const hasText = !isNotice && !message.deleted;
	const sender = isNotice ? undefined : message.sender?.contact;

	return {
		id: message.id,
		body: (hasText && (message.body || fileName(message))) || undefined,
		at: message.createdAt > 0 ? message.createdAt : undefined,
		senderContact: sender?.sub
			? {
					sub: sender.sub,
					iss: sender.iss,
				}
			: undefined,
	};
}
