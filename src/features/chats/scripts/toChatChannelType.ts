import { ChatChannelType } from '../enums/ChatChannelType.enum';

const TYPE_PREFIX = 'THREAD_CHANNEL_TYPE_';
const chatChannelTypes: readonly string[] = Object.values(ChatChannelType);

function isChatChannelType(value: string): value is ChatChannelType {
	return chatChannelTypes.includes(value);
}

/**
 * The chat channel's type as the REST thread names it. The thread read over
 * REST sends the enum (`THREAD_CHANNEL_TYPE_WHATSAPP`), while the backend names
 * the same types in short form (`whatsapp`, `viber_bm`); both are taken. An
 * unknown type is absent rather than guessed.
 */
export function toChatChannelType(type?: string): ChatChannelType | undefined {
	if (!type) return undefined;
	if (isChatChannelType(type)) return type;
	const prefixed = `${TYPE_PREFIX}${type.toUpperCase()}`;
	return isChatChannelType(prefixed) ? prefixed : undefined;
}
