import { ChatChannelType } from '../enums/ChatChannelType.enum';
import { toChatChannelType } from './toChatChannelType';

// Types whose username is not for people to read: Facebook's is the page-scoped
// id (PSID), WhatsApp's the phone number without its plus (wa_id).
const UNREADABLE_USERNAME_TYPES: ReadonlySet<ChatChannelType> = new Set([
	ChatChannelType.ThreadChannelTypeFacebook,
	ChatChannelType.ThreadChannelTypeWhatsapp,
]);

/**
 * The client's username, unless it is not for people to read: on Facebook and
 * WhatsApp by type, told by the client's own channel type, which the contact
 * carries whether or not the thread names its channel; and on any channel when
 * it only repeats the client's id (`sub`), as a Telegram account without a
 * @username has it.
 */
export function toReadableUsername(client?: {
	username?: string;
	sub?: string;
	type?: string;
}): string | undefined {
	if (!client?.username || client.username === client.sub) return undefined;
	const type = toChatChannelType(client.type);
	return type && UNREADABLE_USERNAME_TYPES.has(type)
		? undefined
		: client.username;
}
