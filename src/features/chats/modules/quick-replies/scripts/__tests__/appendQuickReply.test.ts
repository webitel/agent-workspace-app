import { describe, expect, it } from 'vitest';

import { appendQuickReply } from '../appendQuickReply';

describe('appendQuickReply', () => {
	it('adds the reply after the draft, a space between', () => {
		expect(appendQuickReply('Добрий день,', 'Дякуємо за звернення!')).toBe(
			'Добрий день, Дякуємо за звернення!',
		);
	});

	it('is the reply alone on an empty draft', () => {
		expect(appendQuickReply('', 'Дякуємо за звернення!')).toBe(
			'Дякуємо за звернення!',
		);
	});
});
