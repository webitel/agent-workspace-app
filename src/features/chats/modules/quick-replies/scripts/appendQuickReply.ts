/**
 * The draft once a quick reply is picked: the draft the list was opened on with
 * the reply added at its end, a space between. Whatever was typed to search is
 * dropped. Appended, not put at the cursor, as in cc-workspaces.
 *
 * Admin requires a reply's text, but the API's type leaves it optional; an
 * empty one leaves the draft as it was, without a stray space.
 */
export function appendQuickReply(draftOnOpen: string, reply: string): string {
	if (!reply) return draftOnOpen;
	return draftOnOpen ? `${draftOnOpen} ${reply}` : reply;
}
