import { WebitelImApiGatewayV1ThreadChannelType as ChannelType } from '@webitel/api-services/gen/models';

export { ChannelType };

const TYPE_PREFIX = 'THREAD_CHANNEL_TYPE_';
const channelTypes: readonly string[] = Object.values(ChannelType);

function isChannelType(value: string): value is ChannelType {
	return channelTypes.includes(value);
}

/**
 * The chat channel's type as the REST thread names it. The thread read over
 * REST sends the enum (`THREAD_CHANNEL_TYPE_WHATSAPP`), while the backend names
 * the same types in short form (`whatsapp`, `viber_bm`); both are taken. An
 * unknown type is absent rather than guessed.
 */
export function toChatChannelType(type?: string): ChannelType | undefined {
	if (!type) return undefined;
	if (isChannelType(type)) return type;
	const prefixed = `${TYPE_PREFIX}${type.toUpperCase()}`;
	return isChannelType(prefixed) ? prefixed : undefined;
}

/**
 * The wt-icon a chat channel is drawn with (AC_06.03.02). Keyed by every
 * channel type the backend sends, so a type added there fails the typecheck
 * here until it is given an icon. Viber BM is the gateway the spec calls
 * Infobip, and is drawn with its logo.
 */
const CHANNEL_ICONS: Record<ChannelType, string | undefined> = {
	[ChannelType.ThreadChannelTypeUnspecified]: undefined,
	[ChannelType.ThreadChannelTypeWhatsapp]: 'messenger-whatsapp',
	[ChannelType.ThreadChannelTypeFacebook]: 'messenger-facebook',
	[ChannelType.ThreadChannelTypeViberBm]: 'messenger-infobip',
	[ChannelType.ThreadChannelTypeViber]: 'messenger-viber',
	[ChannelType.ThreadChannelTypePortal]: 'portal',
	[ChannelType.ThreadChannelTypeWidget]: 'messenger-web-chat',
	[ChannelType.ThreadChannelTypeCustom]: 'custom-chat-gateway',
	[ChannelType.ThreadChannelTypeTelegramBot]: 'telegram-bot',
	[ChannelType.ThreadChannelTypeTelegramApp]: 'messenger-telegram',
	[ChannelType.ThreadChannelTypeInstagram]: 'instagram',
};

export function toChannelIcon(type?: ChannelType): string | undefined {
	return type ? CHANNEL_ICONS[type] : undefined;
}

/**
 * The messenger a chat channel belongs to, as its brand is written: a proper
 * name, the same in every language, so not a locale key. A widget, a portal
 * and a custom gateway are no brand and have none.
 */
const CHANNEL_BRANDS: Record<ChannelType, string | undefined> = {
	[ChannelType.ThreadChannelTypeUnspecified]: undefined,
	[ChannelType.ThreadChannelTypeWhatsapp]: 'WhatsApp',
	[ChannelType.ThreadChannelTypeFacebook]: 'Facebook',
	[ChannelType.ThreadChannelTypeViberBm]: 'Viber',
	[ChannelType.ThreadChannelTypeViber]: 'Viber',
	[ChannelType.ThreadChannelTypePortal]: undefined,
	[ChannelType.ThreadChannelTypeWidget]: undefined,
	[ChannelType.ThreadChannelTypeCustom]: undefined,
	[ChannelType.ThreadChannelTypeTelegramBot]: 'Telegram',
	[ChannelType.ThreadChannelTypeTelegramApp]: 'Telegram',
	[ChannelType.ThreadChannelTypeInstagram]: 'Instagram',
};

export function toChannelBrand(type?: ChannelType): string | undefined {
	return type ? CHANNEL_BRANDS[type] : undefined;
}
