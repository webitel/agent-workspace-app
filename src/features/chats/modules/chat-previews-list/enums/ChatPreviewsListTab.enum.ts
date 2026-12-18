export const ChatPreviewsListTab = {
	Active: 'chat-previews-list-active',
	Snoozed: 'chat-previews-list-snoozed',
} as const;

export type ChatPreviewsListTab =
	(typeof ChatPreviewsListTab)[keyof typeof ChatPreviewsListTab];
