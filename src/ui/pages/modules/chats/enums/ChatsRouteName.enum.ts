export const ChatsRouteName = {
	ChatWindow: 'chat-window',
} as const;

export type ChatsRouteName =
	(typeof ChatsRouteName)[keyof typeof ChatsRouteName];
