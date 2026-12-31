import { toVariableRows } from '../../variables/scripts/toVariableRows';
import type { VariableRow } from '../../variables/types/Variables.types';
import {
	type ChatVariableSources,
	mergeChatVariables,
} from './mergeChatVariables';

/**
 * Builds the Info tab's Key/Value rows from the two places a chat keeps
 * variables, the call-center task and the chat thread: one row per key.
 */
export function toInfoRows(sources: ChatVariableSources): VariableRow[] {
	return toVariableRows(mergeChatVariables(sources), 'chat');
}
