import type { Task } from 'webitel-sdk';

import { toClientName } from './toClientName';

export interface ChatHeader {
	/** the client's messenger username (AC_03.01.01); falls back to their name */
	name?: string;
	queueName?: string;
}

/**
 * Maps an SDK chat `Task` onto what the top bar shows. Same sources as the
 * incoming offer (`toChatOfferContent`), so a chat reads the same before
 * and after it is accepted.
 *
 * The name is the client's from the thread's members once a chat list page
 * has brought them; until then, and for an offer, it is the task's.
 */
export function toChatHeader(
	task: Task,
	clientContact?: {
		username?: string;
		name?: string;
	},
): ChatHeader {
	return {
		name:
			toClientName(clientContact) ||
			task.displayNumber ||
			task.displayName ||
			undefined,
		queueName: task.queue?.name || undefined,
	};
}
