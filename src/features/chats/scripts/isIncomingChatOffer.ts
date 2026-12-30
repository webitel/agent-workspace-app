import type { Task } from 'webitel-sdk';

import { isChatTask } from './isChatTask';

/**
 * Whether a chat task is currently being offered to this agent.
 *
 * Read from the task's timestamps, not from `state === JobState.Offering`:
 * WS-19 read the SDK then installed (26.4.31) as never setting `state` to
 * `offering` for a chat. The installed SDK does set `state` from most task
 * frames (`Agent.onChannelEvent` ends with `task.setState(e.status)`);
 * switching to it is TD-28.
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
// TECH-DEBT(TD-28): timestamps, not `state`
export function isIncomingChatOffer(task: Task): boolean {
	if (!task) return false;

	return (
		isChatTask(task) &&
		task.offeringAt > 0 &&
		task.bridgedAt === 0 &&
		task.closedAt === 0
	);
}
