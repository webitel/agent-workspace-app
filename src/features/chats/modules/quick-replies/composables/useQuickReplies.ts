import { computed, nextTick, type Ref, ref, watch } from 'vue';

import { fillQuickReplyVariables } from '../scripts/fillQuickReplyVariables';
import { toQuickReplySearch } from '../scripts/toQuickReplySearch';

/**
 * The quick replies of one chat composer: whether their list is open, what it
 * searches, and what picking one does to the draft. The host owns the draft
 * (the composer's v-model) and says where the chat's variables come from.
 *
 * As in cc-workspaces, the composer's field is the search while the list is
 * open: the draft is remembered on opening, and what is typed after it is the
 * search. Emptying the field drops the remembered draft. Closing without a pick
 * leaves the field as it reads.
 */
export function useQuickReplies({
	draft,
	variables,
	onOpen,
}: {
	draft: Ref<string>;
	variables: () => Record<string, unknown>;
	/** e.g. refresh the variables a pick will be filled from */
	onOpen?: () => void;
}) {
	const isOpen = ref(false);
	const draftOnOpen = ref('');
	// the composer's own focus, handed over by its actions slot on opening
	let focusComposer: (() => void) | undefined;

	const search = computed(() =>
		isOpen.value ? toQuickReplySearch(draft.value, draftOnOpen.value) : '',
	);

	/**
	 * @author Polina Sukhorukova
	 * A field emptied while the list is open, by Alt+D or by hand, takes the
	 * remembered draft with it, or a pick would bring the erased text back. Sync,
	 * so that text typed right after cannot hide that the field was empty
	 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
	 */
	watch(
		draft,
		(value) => {
			if (isOpen.value && !value) draftOnOpen.value = '';
		},
		{
			flush: 'sync',
		},
	);

	function open(focus?: () => void) {
		draftOnOpen.value = draft.value;
		focusComposer = focus;
		isOpen.value = true;
		onOpen?.();
		// typing searches at once
		focus?.();
	}

	function close() {
		if (!isOpen.value) return;
		isOpen.value = false;
		focusComposer?.();
	}

	function toggle(focus?: () => void) {
		if (isOpen.value) close();
		else open(focus);
	}

	function pick(text: string) {
		const reply = fillQuickReplyVariables(text, variables());
		// added at the end of the draft the list was opened on, a space between,
		// as in cc-workspaces; what was typed to search is dropped. Admin requires
		// a reply's text but the API's type does not: an empty one adds nothing
		draft.value = [
			draftOnOpen.value,
			reply,
		]
			.filter(Boolean)
			.join(' ');
		isOpen.value = false;
		// after the field has rendered the new draft, so the caret lands at its end
		void nextTick(() => focusComposer?.());
	}

	/**
	 * @author Polina Sukhorukova
	 * "/" typed into an empty field opens the list, as the button does, and is not
	 * kept: the search starts empty. Anywhere else, pasted with more text or typed
	 * while the list is open, it is an ordinary character. Called with each change
	 * of the draft; says whether it opened the list
	 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
	 */
	function openOnSlash(
		value: string,
		previous: string,
		focus?: () => void,
	): boolean {
		if (isOpen.value || previous !== '' || value !== '/') return false;
		draft.value = '';
		open(focus);
		return true;
	}

	/** Drops the list without touching focus, e.g. when the chat changes. */
	function reset() {
		isOpen.value = false;
		focusComposer = undefined;
	}

	return {
		isOpen,
		search,
		open,
		close,
		toggle,
		pick,
		openOnSlash,
		reset,
	};
}
