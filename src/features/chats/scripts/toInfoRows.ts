import { toVariableRows } from '../../variables/scripts/toVariableRows';
import type { VariableRow } from '../../variables/types/Variables.types';
import type { ThreadVariablesModel } from '../types/ChatSession.types';
import { toThreadVariableValues } from './toThreadVariableValues';

/**
 * Builds the Info tab's Key/Value rows from the two places a chat keeps
 * variables: the call-center task and the chat thread. Task rows come first.
 * A key present in both sources yields two rows, deliberately — neither source
 * is more authoritative, and the agent should see both.
 */
export function toInfoRows({
	taskVariables,
	threadVariables,
}: {
	taskVariables?: Record<string, unknown>;
	threadVariables?: ThreadVariablesModel['variables'];
}): VariableRow[] {
	return [
		...toVariableRows(taskVariables, 'task'),
		...toVariableRows(toThreadVariableValues(threadVariables), 'thread'),
	];
}
