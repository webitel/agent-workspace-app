import type { ContactModel } from '@webitel/chat-web-sdk';
import type { Task } from 'webitel-sdk';
import { toReadableUsername } from '../../../scripts/toReadableUsername';

/**
 * Whether a chat matches what the agent typed in the list's search: a
 * case-insensitive part of what its row can call the client (AC_02.01.03).
 *
 * The row shows the client's readable username, else their name, else their
 * phone, so the agent can type any of them. The task's `displayName` covers a
 * chat whose client has not been read yet. An empty search matches everything.
 */
export function matchesChatSearch({
	task,
	client,
	query,
}: {
	task: Task;
	client?: ContactModel;
	query: string;
}): boolean {
	const wanted = query.trim().toLowerCase();
	if (!wanted) return true;

	return [
		toReadableUsername(client),
		client?.name,
		client?.phone,
		task.displayName,
	].some((name) => name?.toLowerCase().includes(wanted));
}
