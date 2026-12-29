import type { ThreadVariablesModel } from '../types/ChatSession.types';
import { toThreadVariableValues } from './toThreadVariableValues';

/** The two places a chat keeps variables. */
export interface ChatVariableSources {
	taskVariables?: Record<string, unknown>;
	threadVariables?: ThreadVariablesModel['variables'];
}

/**
 * A chat's variables as one map, one value per key: the task's first, then the
 * keys only the thread has. A flow's export writes a variable to both, so most
 * keys are shared; on a shared key the thread's value wins, as it is re-read
 * while the task's stays what it was when the queue distributed the chat.
 */
export function mergeChatVariables({
	taskVariables,
	threadVariables,
}: ChatVariableSources): Record<string, unknown> {
	return {
		...taskVariables,
		...toThreadVariableValues(threadVariables),
	};
}
