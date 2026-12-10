import { ChatChannelType } from './ChatChannelType.enum';

// The messenger a chat channel belongs to, as its brand is written: a proper
// name, the same in every language, so not a locale key. A widget, a portal
// and a custom gateway are no brand and have none. Keyed by every channel
// type, as ChatChannelIcon is.
export const ChatChannelBrand = {
	[ChatChannelType.ThreadChannelTypeUnspecified]: undefined,
	[ChatChannelType.ThreadChannelTypeWhatsapp]: 'WhatsApp',
	[ChatChannelType.ThreadChannelTypeFacebook]: 'Facebook',
	[ChatChannelType.ThreadChannelTypeViberBm]: 'Viber',
	[ChatChannelType.ThreadChannelTypeViber]: 'Viber',
	[ChatChannelType.ThreadChannelTypePortal]: undefined,
	[ChatChannelType.ThreadChannelTypeWidget]: undefined,
	[ChatChannelType.ThreadChannelTypeCustom]: undefined,
	[ChatChannelType.ThreadChannelTypeTelegramBot]: 'Telegram',
	[ChatChannelType.ThreadChannelTypeTelegramApp]: 'Telegram',
	[ChatChannelType.ThreadChannelTypeInstagram]: 'Instagram',
} as const satisfies Record<ChatChannelType, string | undefined>;
