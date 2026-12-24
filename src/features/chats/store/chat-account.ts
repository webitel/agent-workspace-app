import type { AccountModel } from '@webitel/chat-web-sdk';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, shallowRef } from 'vue';

import { useUserinfoStore } from '../../userinfo/stores/userinfoStore';
import { accountService } from '../api/chatSdk';
import { WEBITEL_ISSUER } from '../scripts/findSelfMemberId';
import type { ContactIdentity } from '../scripts/isSelfContact';

/**
 * The agent's own account in the chat backend: who they are in a thread, which
 * is how their messages are told from the client's. The chats store loads it
 * once at startup, since it does not change within a session, and everything
 * that needs to make that distinction (the chat sessions, the chat list) reads
 * it here.
 *
 * It stays `null` until it loads, and when the request fails: the thread then
 * shows no delivery ticks and a preview does not say who wrote the last
 * message, but both still work. Nothing asks again on its own; a later
 * `load()` makes a fresh request.
 *
 * Logout navigates away (userinfo store: window.location.href = authUrl), so
 * the account never outlives the session it belongs to.
 */
export const useChatAccountStore = defineStore('chat-account', () => {
	// reassigned, never mutated, so shallow reactivity is enough
	const account = shallowRef<AccountModel | null>(null);
	// the request in flight, so concurrent callers share one
	let request: Promise<AccountModel> | null = null;
	const userinfoStore = useUserinfoStore();

	/**
	 * Who the agent is in the chat backend, for chat-web-sdk's `self`: the
	 * account's contact once it loaded, and until then (or when it failed) the
	 * webitel contact whose subject is their user id, which is what that
	 * account is. `undefined` only when neither is known.
	 */
	const selfContact = computed<ContactIdentity | undefined>(() => {
		if (account.value?.contact?.sub) return account.value.contact;
		const { userId } = userinfoStore;
		if (userId == null || userId === '') return undefined;
		return {
			iss: WEBITEL_ISSUER,
			sub: String(userId),
		};
	});

	async function load() {
		if (account.value) return account.value;

		try {
			request ??= accountService.getAccount();
			account.value = await request;
		} catch {
			// stays null; the next load() makes a fresh request
		} finally {
			request = null;
		}

		return account.value;
	}

	return {
		// state
		account,

		// getters
		selfContact,

		// actions
		load,
	};
});

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(useChatAccountStore, import.meta.hot));
}
