import type { TransferAgentStatus } from '../../../../../../transfer/enums/TransferAgentStatus.enum';

export interface TransferUserRow {
	id: string;
	name: string;
	extension?: string;
	status?: TransferAgentStatus;
}
