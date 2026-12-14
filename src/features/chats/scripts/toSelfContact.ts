import type { AccountModel } from '@webitel/chat-web-sdk';

import { WEBITEL_ISSUER } from './findSelfMemberId';
import type { ContactIdentity } from './isSelfContact';

/**
 * Who the agent is in the chat backend, for chat-web-sdk's `self`: their chat
 * account's contact once it loaded, and until then (or when it failed) the
 * webitel contact whose subject is their user id, which is what that account
 * is. `undefined` only when neither is known.
 */
export function toSelfContact({
	account,
	webitelUserId,
}: {
	account: AccountModel | null;
	webitelUserId?: string | number | null;
}): ContactIdentity | undefined {
	if (account?.contact?.sub) return account.contact;
	if (webitelUserId == null || webitelUserId === '') return undefined;

	return {
		iss: WEBITEL_ISSUER,
		sub: String(webitelUserId),
	};
}
