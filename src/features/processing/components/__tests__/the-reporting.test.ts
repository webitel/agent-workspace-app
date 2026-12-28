import { createTestingPinia } from '@pinia/testing';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import type { Task } from 'webitel-sdk';

vi.mock('@webitel/ui-sdk/components', () => ({
	WtRadio: {
		name: 'WtRadio',
		props: [
			'selected',
			'label',
			'value',
		],
		emits: [
			'update:selected',
		],
		template:
			'<label class="wt-radio-stub" @click="$emit(\'update:selected\', value)">{{ label }}</label>',
	},
	WtTextarea: {
		name: 'WtTextarea',
		props: [
			'modelValue',
			'label',
		],
		emits: [
			'update:modelValue',
		],
		template: '<textarea class="wt-textarea-stub" />',
	},
	WtButton: {
		name: 'WtButton',
		props: [
			'color',
			'disabled',
			'loading',
		],
		emits: [
			'click',
		],
		template:
			'<button class="wt-button-stub" @click="$emit(\'click\')"><slot /></button>',
	},
}));

vi.mock('../fields/processing-form-datetimepicker.vue', () => ({
	default: {
		name: 'ProcessingFormDatetimepicker',
		props: [
			'modelValue',
		],
		template: '<div class="datetimepicker-stub" />',
	},
}));

import TheReporting from '../the-reporting.vue';

// a report left mounted would stay subscribed to the hotkeys of the next test
enableAutoUnmount(afterEach);

let nextId = 1;

function makeTask({ isMember = true } = {}) {
	const task = reactive({
		id: nextId++,
		isMember,
		reportedAt: 0,
		reporting: vi.fn(() => {
			task.reportedAt = Date.now();
			return Promise.resolve({});
		}),
	});
	return task;
}

const mountReporting = (task: ReturnType<typeof makeTask>) =>
	mount(TheReporting, {
		props: {
			task: task as unknown as Task,
		},
		attachTo: document.body,
		global: {
			plugins: [
				createTestingPinia({
					stubActions: false,
					createSpy: vi.fn,
				}),
			],
		},
	});

const clickRadio = async (
	wrapper: ReturnType<typeof mountReporting>,
	index: number,
) => {
	await wrapper.findAll('.wt-radio-stub')[index].trigger('click');
};

describe('the-reporting', () => {
	it('asks whether the task was successful, with no next distribution for a success', () => {
		const wrapper = mountReporting(makeTask());

		expect(wrapper.text()).toContain('ui.processing.reporting.isSuccess');
		expect(wrapper.findAll('.wt-radio-stub')).toHaveLength(2);
		expect(wrapper.find('.datetimepicker-stub').exists()).toBe(false);
		expect(wrapper.find('.wt-textarea-stub').exists()).toBe(true);
	});

	it('offers to schedule the next distribution for a failed member call', async () => {
		const wrapper = mountReporting(makeTask());

		await clickRadio(wrapper, 1);

		expect(wrapper.text()).toContain(
			'ui.processing.reporting.nextDistributeAtTitle',
		);
		expect(wrapper.find('.datetimepicker-stub').exists()).toBe(true);

		await clickRadio(wrapper, 3);
		expect(wrapper.find('.datetimepicker-stub').exists()).toBe(false);
	});

	it('does not offer the next distribution for a call with no member behind it', async () => {
		const wrapper = mountReporting(
			makeTask({
				isMember: false,
			}),
		);

		await clickRadio(wrapper, 1);

		expect(wrapper.findAll('.wt-radio-stub')).toHaveLength(2);
		expect(wrapper.find('.datetimepicker-stub').exists()).toBe(false);
	});

	it('sends the report, then offers to edit it', async () => {
		const task = makeTask();
		const wrapper = mountReporting(task);
		expect(wrapper.find('.wt-button-stub').text()).toBe('reusable.send');

		await wrapper.find('.wt-button-stub').trigger('click');
		await flushPromises();

		expect(task.reporting).toHaveBeenCalledWith({
			success: true,
			description: '',
		});
		expect(wrapper.find('.wt-button-stub').text()).toBe('reusable.edit');
	});

	it('puts focus on the send button on Alt+1, without sending (WS-164)', () => {
		const task = makeTask();
		const wrapper = mountReporting(task);
		const button = wrapper.find('.wt-button-stub').element as HTMLElement;
		const focus = vi.spyOn(button, 'focus');

		document.body.dispatchEvent(
			new KeyboardEvent('keydown', {
				code: 'Digit1',
				altKey: true,
				cancelable: true,
			}),
		);

		expect(document.activeElement).toBe(button);
		expect(focus).toHaveBeenCalledWith({
			focusVisible: true,
		});
		expect(task.reporting).not.toHaveBeenCalled();
	});
});
