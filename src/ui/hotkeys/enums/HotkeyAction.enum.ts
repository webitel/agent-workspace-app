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
	ClearDraft: 'clearDraft',
	// the action buttons of the processing form or Reporting, by their place: one action per key
	FocusFormAction1: 'focusFormAction1',
	FocusFormAction2: 'focusFormAction2',
	FocusFormAction3: 'focusFormAction3',
	FocusFormAction4: 'focusFormAction4',
	FocusFormAction5: 'focusFormAction5',
	FocusFormAction6: 'focusFormAction6',
	FocusFormAction7: 'focusFormAction7',
	FocusFormAction8: 'focusFormAction8',
	FocusFormAction9: 'focusFormAction9',
} as const;

/** `FocusFormAction1`…`FocusFormAction9`, in the order of the buttons. */
export const FOCUS_FORM_ACTIONS = [
	HotkeyAction.FocusFormAction1,
	HotkeyAction.FocusFormAction2,
	HotkeyAction.FocusFormAction3,
	HotkeyAction.FocusFormAction4,
	HotkeyAction.FocusFormAction5,
	HotkeyAction.FocusFormAction6,
	HotkeyAction.FocusFormAction7,
	HotkeyAction.FocusFormAction8,
	HotkeyAction.FocusFormAction9,
] as const;

export type HotkeyAction = (typeof HotkeyAction)[keyof typeof HotkeyAction];
