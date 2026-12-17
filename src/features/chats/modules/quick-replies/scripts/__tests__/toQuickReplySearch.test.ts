import { describe, expect, it } from 'vitest';

import { toQuickReplySearch } from '../toQuickReplySearch';

describe('toQuickReplySearch', () => {
	it('searches what was typed after the draft the list was opened on', () => {
		expect(toQuickReplySearch('Добрий день, погод', 'Добрий день,')).toBe(
			'погод',
		);
	});

	it('searches the whole field when the list was opened on an empty draft', () => {
		expect(toQuickReplySearch('дякую', '')).toBe('дякую');
	});

	it('has nothing to search until something is typed', () => {
		expect(toQuickReplySearch('Добрий день,', 'Добрий день,')).toBe('');
	});

	it('searches the whole field once the draft itself was edited', () => {
		expect(toQuickReplySearch('Добрий вечір', 'Добрий день,')).toBe(
			'Добрий вечір',
		);
	});

	it('takes the draft literally, regex characters included', () => {
		expect(toQuickReplySearch('(1+1)? [ok] погода', '(1+1)? [ok]')).toBe(
			'погода',
		);
	});

	it('collapses and trims whitespace', () => {
		expect(toQuickReplySearch('Hi   bot \n auth  ', 'Hi')).toBe('bot auth');
	});
});
