export type LastMessageSender = 'client' | 'agent';

/** What a row of the chat list shows for one chat (CONTEXT.md: Chat preview). */
export interface ChatPreview {
	/** The client's readable messenger username, else their name, else their phone. */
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
