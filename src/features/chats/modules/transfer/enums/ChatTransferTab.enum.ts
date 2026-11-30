export const ChatTransferTab = {
	Agents: 'agents',
	Bots: 'bots',
} as const;
export type ChatTransferTab =
	(typeof ChatTransferTab)[keyof typeof ChatTransferTab];
