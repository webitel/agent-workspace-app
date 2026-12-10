/**
 * @author Polina Sukhorukova
 * What a hotkey does, named after the on-screen button it stands in for.
 * Components subscribe to an action, never to a key: which key fires it is
 * decided in `hotkeyBindings` alone, so every combination can be read, and kept
 * free of clashes, in one place
 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
 */
export const HotkeyAction = {
	ToggleNumpad: 'toggleNumpad',
	Accept: 'accept',
	End: 'end',
	ToggleMute: 'toggleMute',
	ToggleHold: 'toggleHold',
	ToggleTransfer: 'toggleTransfer',
} as const;

export type HotkeyAction = (typeof HotkeyAction)[keyof typeof HotkeyAction];
