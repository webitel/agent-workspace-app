import { computed, nextTick, type Ref, ref } from 'vue';

import { appendQuickReply } from '../scripts/appendQuickReply';
import { fillQuickReplyVariables } from '../scripts/fillQuickReplyVariables';
import { toQuickReplySearch } from '../scripts/toQuickReplySearch';

/**
 * The quick replies of one chat composer: whether their list is open, what it
 * searches, and what picking one does to the draft. The host owns the draft
 * (the composer's v-model) and says where the chat's variables come from.
 *
 * As in cc-workspaces, the composer's field is the search while the list is
 * open: the draft is remembered on opening, and what is typed after it is the
 * search. Closing without a pick leaves the field as it reads.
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
		draft.value = appendQuickReply(
			draftOnOpen.value,
			fillQuickReplyVariables(text, variables()),
		);
		isOpen.value = false;
		// after the field has rendered the new draft, so the caret lands at its end
		void nextTick(() => focusComposer?.());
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
		reset,
	};
}
