import { toThreadVariableValues } from '../../../scripts/toThreadVariableValues';
import type { ThreadVariablesModel } from '../../../types/ChatSession.types';

/**
 * The values a quick reply's placeholders are filled from: the task's and the
 * thread's variables in one map. Unlike the Info tab, a placeholder needs one
 * value, so on a shared key the thread's wins — it is what bots and flows set
 * since the queue distributed the chat.
 */
export function toQuickReplyVariables({
	taskVariables,
	threadVariables,
}: {
	taskVariables?: Record<string, unknown>;
	threadVariables?: ThreadVariablesModel['variables'];
}): Record<string, unknown> {
	return {
		...taskVariables,
		...toThreadVariableValues(threadVariables),
	};
}
