import { describe, expect, it } from 'vitest';

import { hotkeyBindings } from '../../config/hotkeyBindings.config';
import { HotkeyAction } from '../../enums/HotkeyAction.enum';
import { getHotkeyAction } from '../getHotkeyAction';

const press = (init: KeyboardEventInit) => new KeyboardEvent('keydown', init);

describe('getHotkeyAction', () => {
	it('maps Alt and a bound key to its action', () => {
		expect(
			getHotkeyAction(
				press({
					code: 'KeyN',
					key: 'n',
					altKey: true,
				}),
			),
		).toBe(HotkeyAction.ToggleNumpad);
	});

	it('matches the physical key, not the character Option types on macOS', () => {
		expect(
			getHotkeyAction(
				press({
					code: 'KeyN',
					key: '˜',
					altKey: true,
				}),
			),
		).toBe(HotkeyAction.ToggleNumpad);
	});

	it('ignores a bound key pressed without Alt', () => {
		expect(
			getHotkeyAction(
				press({
					code: 'KeyN',
					key: 'n',
				}),
			),
		).toBeUndefined();
	});

	it.each([
		[
			'Ctrl (AltGr on Windows)',
			{
				ctrlKey: true,
			},
		],
		[
			'Shift',
			{
				shiftKey: true,
			},
		],
		[
			'Meta',
			{
				metaKey: true,
			},
		],
	])('ignores Alt pressed together with %s', (_, modifier) => {
		expect(
			getHotkeyAction(
				press({
					code: 'KeyN',
					altKey: true,
					...modifier,
				}),
			),
		).toBeUndefined();
	});

	it('ignores the repeats of a held key', () => {
		expect(
			getHotkeyAction(
				press({
					code: 'KeyN',
					altKey: true,
					repeat: true,
				}),
			),
		).toBeUndefined();
	});

	it('ignores a key pressed while an IME composes text', () => {
		expect(
			getHotkeyAction(
				press({
					code: 'KeyN',
					altKey: true,
					isComposing: true,
				}),
			),
		).toBeUndefined();
	});

	it('ignores an unbound key', () => {
		expect(
			getHotkeyAction(
				press({
					code: 'KeyQ',
					altKey: true,
				}),
			),
		).toBeUndefined();
	});
});

describe('hotkeyBindings', () => {
	it('binds each key to one action at most', () => {
		const codes = Object.values(hotkeyBindings);

		expect(new Set(codes).size).toBe(codes.length);
	});
});
