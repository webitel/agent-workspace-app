/**
 * The draft once a quick reply is picked: the draft the list was opened on with
 * the reply added at its end, a space between. Whatever was typed to search is
 * dropped. Appended, not put at the cursor, as in cc-workspaces.
 */
export function appendQuickReply(draftOnOpen: string, reply: string): string {
	return draftOnOpen ? `${draftOnOpen} ${reply}` : reply;
}
