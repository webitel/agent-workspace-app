import type {
	ContactsIMClient,
	WebitelContactsContact,
} from '@webitel/api-services/gen/models';
import { ProviderIconType } from '@webitel/ui-sdk/enums';

import { ChatChannelIcon } from '../../../../../features/chats/enums/ChatChannelIcon.enum';
import { toChatChannelType } from '../../../../../features/chats/scripts/toChatChannelType';

export interface ContactCommunicationItem {
	id: string;
	value: string;
	/** wt-icon name; absent when the gateway has no icon in ui-sdk */
	icon?: string;
}

export interface ContactCommunication {
	phones: ContactCommunicationItem[];
	messaging: ContactCommunicationItem[];
	emails: ContactCommunicationItem[];
}

const PHONE_ICON = 'call--filled';
const EMAIL_ICON = 'ws-navigation-email';

/**
 * The same messenger comes under different names: a Telegram bot is `telegram`
 * in `ChatGatewayProvider` and `telegram_bot` among the chat channel types, so
 * both are looked up.
 */
function toGatewayIcon(protocol?: string): string | undefined {
	if (!protocol) return undefined;
	if (Object.hasOwn(ProviderIconType, protocol)) {
		return ProviderIconType[protocol as keyof typeof ProviderIconType];
	}
	const channelType = toChatChannelType(protocol);
	return channelType && ChatChannelIcon[channelType];
}

/**
 * A messenger record has either a legacy chat client (`user`) or an IM-stack
 * contact (`imContactId`), never both; the latter comes without a name, so it
 * shows as the gateway icon alone. Every record is kept, even one with neither
 * a name nor a known gateway.
 */
function toMessagingItem({
	id,
	user,
	protocol,
}: ContactsIMClient): ContactCommunicationItem {
	return {
		id: id ?? '',
		// KNOWN-ISSUE(KI-36): IM-stack records carry no name
		// KNOWN-ISSUE(KI-37): `user.name` holds name and username
		value: user?.name ?? '',
		icon: toGatewayIcon(protocol),
	};
}

/**
 * Maps a contact onto the Phones / Messaging / Emails tabs of the card's
 * Communication section, keeping the order the API returns.
 */
export function toContactCommunication(
	contact: WebitelContactsContact,
): ContactCommunication {
	return {
		phones: (contact.phones?.data ?? [])
			.filter(({ number }) => number)
			.map(({ id, number }) => ({
				id: id ?? '',
				value: number ?? '',
				icon: PHONE_ICON,
			})),
		messaging: (contact.imclients?.data ?? []).map(toMessagingItem),
		emails: (contact.emails?.data ?? [])
			.filter(({ email }) => email)
			.map(({ id, email }) => ({
				id: id ?? '',
				value: email ?? '',
				icon: EMAIL_ICON,
			})),
	};
}
