import type { HotkeyAction } from '../enums/HotkeyAction.enum';
import { hotkeyActionByCode } from '../mappings/hotkeyBindings';

/**
 * @author Polina Sukhorukova
 * The hotkey a key press stands for, if any. Alt must be the only modifier: on
 * Windows Ctrl+Alt is AltGr, which types letters in the Ukrainian and Polish
 * layouts (ґ, ą), and a combination with Shift or Meta is left to the browser
 * and the OS. A key held down repeats its keydown, which would toggle what it
 * toggles over and over, so only the first one counts. A key pressed while an
 * IME composes text belongs to the composition
 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
 */
export function getHotkeyAction(
	event: KeyboardEvent,
): HotkeyAction | undefined {
	if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
		return undefined;
	}
	if (event.repeat || event.isComposing) return undefined;

	return hotkeyActionByCode.get(event.code);
}
