import type { ContactIdentity } from '../scripts/isSelfContact';

/**
 * A chat's newest message as the app shows it (CONTEXT.md: Last message). Not
 * the SDK message: only a few facts of it are needed, and holding the whole
 * class would keep it in a reactive store.
 */
export interface LastMessage {
	id: string;
	body?: string;
	/** Epoch ms. Absent when the message carried no usable timestamp. */
	at?: number;
	/** Who wrote it, compared against the agent's own account. */
	senderContact?: ContactIdentity;
}
