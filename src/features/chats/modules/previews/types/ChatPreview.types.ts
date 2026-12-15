import type { ChatChannelType } from '../../../enums/ChatChannelType.enum';
import type { ContactIdentity } from '../../../scripts/isSelfContact';

/**
 * A chat's newest message as the chat preview shows it (CONTEXT.md: Last
 * message). Not the SDK message: the preview needs three facts from it and
 * nothing else, and holding the whole class would keep it in a reactive store.
 */
export interface LastMessage {
	id: string;
	body?: string;
	/** Epoch ms. Absent when the message carried no usable timestamp. */
	at?: number;
	/** Who wrote it, compared against the agent's own account. */
	senderContact?: ContactIdentity;
}

/** The agent, or whoever else wrote it: the client, a bot, a colleague. */
export type LastMessageSender = 'agent' | 'interlocutor';

/** The gateway a chat came through, as the chat preview shows it (CONTEXT.md: Chat channel). */
export interface PreviewChannel {
	/** The gateway's own name, never stood in for by its type. */
	name: string;
	/** Picks the logo; absent when the type is unknown. */
	type?: ChatChannelType;
}

/**
 * The client's contact in a chat, from its thread's members: only what names
 * them. Never just "client": that also names the SDK's connection.
 */
export interface PreviewClientContact {
	name?: string;
	username?: string;
}

/** What a row of the chat list shows for one chat (CONTEXT.md: Chat preview). */
export interface ChatPreview {
	/** The client's messenger username, falling back to their name. */
	name?: string;
	queueName?: string;
	lastMessage?: {
		body?: string;
		/** Epoch ms. */
		at?: number;
		/** Absent while it cannot be told, e.g. before the agent's account loads. */
		sender?: LastMessageSender;
	};
}
