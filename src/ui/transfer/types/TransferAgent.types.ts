import type { TransferAgentStatus } from '../enums/TransferAgentStatus.enum';

export interface TransferAgentRow {
	id: string;
	name: string;
	teamName?: string;
	status?: TransferAgentStatus;
	// a chat is transferred to the agent's user, not to the agent (WS-47)
	userId?: string;
}
