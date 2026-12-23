import { enableAutoUnmount, mount } from '@vue/test-utils';
import WtDatepicker from '@webitel/ui-sdk/components/wt-datepicker/wt-datepicker.vue';
import PrimeVue from 'primevue/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ProcessingFormDatetimepicker from '../fields/processing-form-datetimepicker.vue';

/**
 * @author Oleksandr Palonnyi
 * Mounts the real datepicker, not a stub: the bug this guards against is in
 * PrimeVue 4.5.5, which drops a typed date with a time. If this fails after a
 * PrimeVue update, the update brought the bug back; see KI-70 and ADR-0043
 * before changing the test.
 * [WS-243](https://webitel.atlassian.net/browse/WS-243) [FE][NWS] Введене вручну значення в DatePicker / TimePicker скидається при втраті фокусу полем вводу в Post-processing
 */
function mountDatetimepicker(modelValue: number) {
	const wrapper = mount(ProcessingFormDatetimepicker, {
		attachTo: document.body,
		props: {
			modelValue,
			'onUpdate:modelValue': (value: unknown) =>
				wrapper.setProps({
					modelValue: value as number,
				}),
		},
		global: {
			plugins: [
				PrimeVue,
			],
			components: {
				WtDatepicker,
			},
			stubs: {
				WtLabel: true,
				WtButton: true,
				WtIconBtn: true,
				transition: false,
			},
		},
	});
	return wrapper;
}

enableAutoUnmount(afterEach);

describe('processing-form-datetimepicker', () => {
	const initialAt = new Date(2026, 0, 20, 17, 19).getTime();
	const typedAt = new Date(2026, 0, 20, 15, 19).getTime();

	beforeEach(() => {
		vi.stubGlobal(
			'matchMedia',
			vi.fn(() => ({
				matches: false,
				addEventListener: vi.fn(),
				removeEventListener: vi.fn(),
			})),
		);
		vi.stubGlobal(
			'IntersectionObserver',
			class {
				observe = vi.fn();
				disconnect = vi.fn();
			},
		);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('keeps a time typed by hand after the field loses focus', async () => {
		const wrapper = mountDatetimepicker(initialAt);
		const input = wrapper.find('input');
		expect(input.element.value).toBe('20/01/2026 17:19');

		await input.setValue('20/01/2026 15:19');
		await input.trigger('blur');

		expect(wrapper.props('modelValue')).toBe(typedAt);
		expect(input.element.value).toBe('20/01/2026 15:19');
	});

	it('keeps a time typed by hand while the popup is open', async () => {
		const wrapper = mountDatetimepicker(initialAt);
		const input = wrapper.find('input');

		await input.trigger('click');
		await vi.waitFor(() =>
			expect(document.querySelector('[role="dialog"]')).not.toBeNull(),
		);
		await input.setValue('20/01/2026 15:19');
		await input.trigger('keydown', {
			code: 'Enter',
			key: 'Enter',
		});
		await vi.waitFor(() =>
			expect(input.attributes('aria-expanded')).toBe('false'),
		);
		await input.trigger('blur');

		expect(wrapper.props('modelValue')).toBe(typedAt);
		expect(input.element.value).toBe('20/01/2026 15:19');
	});
});
