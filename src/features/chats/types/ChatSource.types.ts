import type { ChatChannelType } from '../enums/ChatChannelType.enum';

/**
 * The channel a chat came through, as the chats tables show it. Both fields can
 * be absent: when the backend fails to look the gate or application up, it
 * sends the channel's id and what else it has stored.
 */
export interface ChatSource {
	/** The name of the gate or application. */
	name?: string;
	/** Picks the logo. */
	type?: ChatChannelType;
}
