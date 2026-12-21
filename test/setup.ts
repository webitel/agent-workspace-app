import { config } from '@vue/test-utils';
import { beforeEach, vi } from 'vitest';
import type { DirectiveBinding } from 'vue';

/**
 * [Claude] stand-in for PrimeVue's v-tooltip (registered by the ui-sdk plugin, which tests
 * don't install): puts the text the tooltip would show on the element as `data-tooltip`,
 * and leaves it off when the tooltip is disabled or empty, so specs can read it
 */
const setTooltip = (
	el: HTMLElement,
	{
		value,
	}: DirectiveBinding<
		| string
		| {
				value?: string;
				disabled?: boolean;
		  }
	>,
) => {
	const text = typeof value === 'object' ? value?.value : value;
	const disabled = typeof value === 'object' && !!value?.disabled;
	if (text && !disabled) el.dataset.tooltip = text;
	else delete el.dataset.tooltip;
};

config.global.directives = {
	...config.global.directives,
	tooltip: {
		mounted: setTooltip,
		updated: setTooltip,
	},
};

/**
 * Global vue-i18n mock — i18n is consumed by nearly every composable/component,
 * so the stub lives here instead of being re-declared per test file.
 *
 * - `t`  echoes the key back, so assertions can match on the locale key.
 * - `te` returns true by default; tests that exercise the "missing translation"
 *   branch import `mockTe` and override it (e.g. `mockTe.mockReturnValue(false)`).
 */
// names prefixed `mock` so vitest allows referencing them in the hoisted factory
export const mockT = vi.fn((key: string) => key);
export const mockTe = vi.fn((_key: string) => true);

// [Claude] spread the real module: ui-sdk creates its own i18n instance (createI18n) on import
vi.mock('vue-i18n', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	useI18n: () => ({
		t: mockT,
		te: mockTe,
		locale: {
			value: 'en',
		},
	}),
}));

/**
 * Global eventBus mock — the shared UI-SDK bus is used wherever notifications
 * are dispatched. Tests assert on `mockEmit` to verify emitted events.
 */
export const mockEmit = vi.fn();

// spread the real module: it also exports plain helpers (convertDuration and
// friends) that production code legitimately uses, and a wholesale replacement
// silently turns those into undefined
vi.mock('@webitel/ui-sdk/scripts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	eventBus: {
		$emit: (...args: unknown[]) => mockEmit(...args),
	},
}));

beforeEach(() => {
	mockT.mockClear();
	mockTe.mockClear();
	mockTe.mockReturnValue(true);
	mockEmit.mockClear();
});
