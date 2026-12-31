export const HomeRouteName = {
	Home: 'home',
} as const;

export type HomeRouteName = (typeof HomeRouteName)[keyof typeof HomeRouteName];
