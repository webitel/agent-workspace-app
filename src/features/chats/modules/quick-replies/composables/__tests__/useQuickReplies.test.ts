import { describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';

import { useQuickReplies } from '../useQuickReplies';

const setup = (initialDraft = '') => {
	const draft = ref(initialDraft);
	const focus = vi.fn();
	const onOpen = vi.fn();
	const quickReplies = useQuickReplies({
		draft,
		variables: () => ({
			name: 'Emily',
		}),
		onOpen,
	});
	return {
		draft,
		focus,
		onOpen,
		quickReplies,
	};
};

describe('useQuickReplies', () => {
	it('searches what is typed after the draft it was opened on', () => {
		const { draft, focus, quickReplies } = setup('Добрий день,');

		quickReplies.open(focus);
		draft.value = 'Добрий день, дяк';

		expect(quickReplies.search.value).toBe('дяк');
	});

	it('searches nothing while closed', () => {
		const { quickReplies } = setup('дяк');

		expect(quickReplies.search.value).toBe('');
	});

	it('focuses the composer and tells the host on opening', () => {
		const { focus, onOpen, quickReplies } = setup();

		quickReplies.open(focus);

		expect(quickReplies.isOpen.value).toBe(true);
		expect(focus).toHaveBeenCalledOnce();
		expect(onOpen).toHaveBeenCalledOnce();
	});

	it('adds a filled reply to the draft it was opened on, dropping the search', async () => {
		const { draft, focus, quickReplies } = setup('Добрий день,');

		quickReplies.open(focus);
		draft.value = 'Добрий день, дяк';
		focus.mockClear();
		// biome-ignore lint/suspicious/noTemplateCurlyInString: a quick reply's own placeholder
		quickReplies.pick('Дякуємо, ${name}!');

		expect(draft.value).toBe('Добрий день, Дякуємо, Emily!');
		expect(quickReplies.isOpen.value).toBe(false);
		await nextTick();
		expect(focus).toHaveBeenCalledOnce();
	});

	it('puts the reply alone in a draft opened empty', () => {
		const { draft, focus, quickReplies } = setup();

		quickReplies.open(focus);
		draft.value = 'дяк';
		quickReplies.pick('Дякуємо за звернення!');

		expect(draft.value).toBe('Дякуємо за звернення!');
	});

	it('adds nothing, not even a space, for an empty reply', () => {
		const { draft, focus, quickReplies } = setup('Добрий день,');

		quickReplies.open(focus);
		draft.value = 'Добрий день, дяк';
		quickReplies.pick('');

		expect(draft.value).toBe('Добрий день,');
	});

	it('leaves the field as it reads when closed without a pick', () => {
		const { draft, focus, quickReplies } = setup('Добрий день,');

		quickReplies.open(focus);
		draft.value = 'Добрий день, дяк';
		quickReplies.close();

		expect(draft.value).toBe('Добрий день, дяк');
		expect(quickReplies.isOpen.value).toBe(false);
	});

	it('toggles open and closed', () => {
		const { focus, quickReplies } = setup();

		quickReplies.toggle(focus);
		expect(quickReplies.isOpen.value).toBe(true);
		quickReplies.toggle(focus);
		expect(quickReplies.isOpen.value).toBe(false);
	});

	it('drops the list on reset without refocusing the composer', () => {
		const { focus, quickReplies } = setup();

		quickReplies.open(focus);
		focus.mockClear();
		quickReplies.reset();

		expect(quickReplies.isOpen.value).toBe(false);
		expect(focus).not.toHaveBeenCalled();
	});

	it('does not bring back with a pick the text erased while open', () => {
		const { draft, focus, quickReplies } = setup('Добрий день');
		quickReplies.open(focus);

		draft.value = '';
		expect(quickReplies.isOpen.value).toBe(true);
		draft.value = 'дяк';
		expect(quickReplies.search.value).toBe('дяк');

		quickReplies.pick('Дякую');
		expect(draft.value).toBe('Дякую');
	});

	describe('"/" in an empty field (WS-164)', () => {
		it('opens the list and drops the "/", so the search starts empty', () => {
			const { draft, focus, onOpen, quickReplies } = setup();
			draft.value = '/';

			const opened = quickReplies.openOnSlash('/', '', focus);

			expect(opened).toBe(true);
			expect(quickReplies.isOpen.value).toBe(true);
			expect(draft.value).toBe('');
			expect(quickReplies.search.value).toBe('');
			expect(focus).toHaveBeenCalledOnce();
			expect(onOpen).toHaveBeenCalledOnce();
		});

		it('leaves the field empty when closed without a pick', () => {
			const { draft, focus, quickReplies } = setup();
			draft.value = '/';
			quickReplies.openOnSlash('/', '', focus);

			quickReplies.close();

			expect(draft.value).toBe('');
		});

		it.each([
			[
				'typed after text',
				'Добрий день/',
				'Добрий день',
			],
			[
				'pasted with more text',
				'/дяк',
				'',
			],
			[
				'typed into a field that was not empty',
				'/',
				' ',
			],
		])('is an ordinary character %s', (_, value, previous) => {
			const { draft, quickReplies } = setup(value);

			expect(quickReplies.openOnSlash(value, previous)).toBe(false);
			expect(quickReplies.isOpen.value).toBe(false);
			expect(draft.value).toBe(value);
		});

		it('is part of the search while the list is open', () => {
			const { draft, focus, quickReplies } = setup();
			quickReplies.open(focus);
			draft.value = '/';

			expect(quickReplies.openOnSlash('/', '')).toBe(false);
			expect(draft.value).toBe('/');
			expect(quickReplies.search.value).toBe('/');
		});
	});
});
