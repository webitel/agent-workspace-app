import type { Task } from 'webitel-sdk';

import { isChatTask } from './isChatTask';

/**
 * Whether a chat task is currently being offered to this agent.
 *
 * Read from the task's timestamps, not from `state === JobState.Offering`: on
 * webitel-sdk ^26.4.14 an offered chat task's `state` still read `"distribute"`
 * (WS-19). The installed SDK does set `state` from most task frames
 * (`Agent.onChannelEvent` ends with `task.setState(e.status)`); switching to it
 * is an open question in ADR-0001.
 *
 * Nor are the SDK's permission getters usable: `allowAccept`, `allowDecline`
 * and `allowClose` are hardcoded to `channel === 'task'`, so all three are
 * `false` for every `im` task.
 *
 * The timestamps the SDK maintains:
 *
 * - `offeringAt > 0` — it has actually been offered to this agent, rather than
 *   merely created by a `distribute` frame
 * - `bridgedAt === 0` — nobody has taken it yet (`setBridged` records it)
 * - `closedAt === 0` — it has not been closed out
 *
 * Missed and closed tasks leave the feed entirely: the agent drops them from
 * its task map, so `allTask()` stops returning them.
 */
export function isIncomingChatOffer(task: Task): boolean {
	if (!task) return false;

	return (
		isChatTask(task) &&
		task.offeringAt > 0 &&
		task.bridgedAt === 0 &&
		task.closedAt === 0
	);
}
