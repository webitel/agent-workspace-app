import { hotkeyBindings } from '../config/hotkeyBindings.config';
import type { HotkeyAction } from '../enums/HotkeyAction.enum';

const actionByCode = new Map(
	Object.entries(hotkeyBindings).map(([action, code]) => [
		code,
		action as HotkeyAction,
	]),
);

/**
 * @author Polina Sukhorukova
 * The hotkey a key press stands for, if any. Alt must be the only modifier: on
 * Windows Ctrl+Alt is AltGr, which types letters in the Ukrainian and Polish
 * layouts (ґ, ą), and a combination with Shift or Meta is left to the browser
 * and the OS. A key held down repeats its keydown, which would toggle what it
 * toggles over and over, so only the first one counts. A key pressed while an
 * IME composes text belongs to the composition
 * [WS-164](https://webitel.atlassian.net/browse/WS-164)
 */
export function getHotkeyAction(
	event: KeyboardEvent,
): HotkeyAction | undefined {
	if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
		return undefined;
	}
	if (event.repeat || event.isComposing) return undefined;

	return actionByCode.get(event.code);
}
