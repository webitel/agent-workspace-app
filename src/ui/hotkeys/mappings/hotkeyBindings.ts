import { HotkeyAction } from '../enums/HotkeyAction.enum';

/**
 * @author Polina Sukhorukova
 * The key of each hotkey, pressed with Alt (Option on macOS). A key is named by
 * its `KeyboardEvent.code`, the physical key, rather than by the character it
 * types: on macOS Option plus a letter types another character (Option+N is
 * "˜"), which is what broke the digit hotkeys of cc-workspaces until WTEL-4516,
 * and the binding stays put on any keyboard layout
 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
 */
export const hotkeyBindings: Record<HotkeyAction, string> = {
	[HotkeyAction.ToggleNumpad]: 'KeyN',
	[HotkeyAction.Accept]: 'KeyA',
	[HotkeyAction.End]: 'KeyE',
	[HotkeyAction.ToggleMute]: 'KeyM',
	[HotkeyAction.ToggleHold]: 'KeyH',
	[HotkeyAction.ToggleTransfer]: 'KeyT',
};

/** The same bindings the other way round, to look a key press up by its code. */
export const hotkeyActionByCode = new Map(
	Object.entries(hotkeyBindings).map(([action, code]) => [
		code,
		action as HotkeyAction,
	]),
);
