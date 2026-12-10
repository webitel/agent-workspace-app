import type { ChatChannelType } from '../../../enums/ChatChannelType.enum';

/**
 * The chat as the right panel's info block shows it (US_06.03). Absent values
 * are `undefined`, so the block hides the line instead of drawing an empty one.
 */
export interface ChatInfoPanelContent {
	channelType?: ChatChannelType;
	/** the chat channel's address, or its name when it has none */
	channel?: string;
	/**
	 * the client as the messenger knows them: their phone, else their readable
	 * username, else their profile name
	 */
	from?: string;
	queueName?: string;
	/**
	 * when the agent accepted the chat, absent while it is an offer: when it
	 * started and where its timer counts from. The task's `createdAt` is not
	 * used, as the task feed resets it on every reload.
	 */
	acceptedAt?: number;
}
