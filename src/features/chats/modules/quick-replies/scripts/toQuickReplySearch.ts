/**
 * While the quick replies are open, the composer's field doubles as their search,
 * as it did in cc-workspaces: what the agent types after the draft they opened
 * the list on is the search. Editing that draft itself leaves no way to tell
 * the two apart, so then the whole field is searched.
 */
export function toQuickReplySearch(text: string, draftOnOpen: string): string {
	const typed = text.startsWith(draftOnOpen)
		? text.slice(draftOnOpen.length)
		: text;
	return typed.replace(/\s+/g, ' ').trim();
}
