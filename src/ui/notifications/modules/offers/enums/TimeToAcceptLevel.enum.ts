export const TimeToAcceptLevel = {
	Low: 'low',
	Medium: 'medium',
	High: 'high',
} as const;

export type TimeToAcceptLevel =
	(typeof TimeToAcceptLevel)[keyof typeof TimeToAcceptLevel];
