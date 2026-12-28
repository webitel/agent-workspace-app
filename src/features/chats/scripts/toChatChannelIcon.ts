import { ChatChannelIcon } from '../enums/ChatChannelIcon.enum';
import type { ChatChannelType } from '../enums/ChatChannelType.enum';

const DEFAULT_CHAT_ICON = 'chat';

/**
 * The wt-icon of a chat's channel: its logo, or the generic chat icon when the
 * type is unknown or has no logo, since a channel of no known type is still a
 * chat.
 */
export function toChatChannelIcon(type?: ChatChannelType): string {
	return (type && ChatChannelIcon[type]) || DEFAULT_CHAT_ICON;
}
