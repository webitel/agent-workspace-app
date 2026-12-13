import { ChatChannelType } from './ChatChannelType.enum';

// The wt-icon a chat channel is drawn with (AC_06.03.02). Keyed by every
// channel type the backend sends, so a type added there fails the typecheck
// here until it is given an icon. Viber BM is the gateway the spec calls
// Infobip, and is drawn with its logo.
export const ChatChannelIcon = {
	[ChatChannelType.ThreadChannelTypeUnspecified]: undefined,
	[ChatChannelType.ThreadChannelTypeWhatsapp]: 'messenger-whatsapp',
	[ChatChannelType.ThreadChannelTypeFacebook]: 'messenger-facebook',
	[ChatChannelType.ThreadChannelTypeViberBm]: 'messenger-infobip',
	[ChatChannelType.ThreadChannelTypeViber]: 'messenger-viber',
	[ChatChannelType.ThreadChannelTypePortal]: 'portal',
	[ChatChannelType.ThreadChannelTypeWidget]: 'messenger-web-chat',
	[ChatChannelType.ThreadChannelTypeCustom]: 'custom-chat-gateway',
	[ChatChannelType.ThreadChannelTypeTelegramBot]: 'telegram-bot',
	[ChatChannelType.ThreadChannelTypeTelegramApp]: 'messenger-telegram',
	[ChatChannelType.ThreadChannelTypeInstagram]: 'instagram',
} as const satisfies Record<ChatChannelType, string | undefined>;
