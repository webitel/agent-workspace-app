import { createTestingPinia } from '@pinia/testing';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, KeepAlive, nextTick, reactive, ref } from 'vue';

import type { ProcessingFormData } from '../../types/ProcessingForm.types';
import ProcessingFormTable from '../fields/form-table/processing-form-table.vue';
import ProcessingFormCaseStatusSelect from '../fields/processing-form-case-status-select.vue';
import ProcessingFormDatetimepicker from '../fields/processing-form-datetimepicker.vue';
import ProcessingFormFile from '../fields/processing-form-file.vue';
import ProcessingFormIFrame from '../fields/processing-form-i-frame.vue';
import ProcessingFormInputText from '../fields/processing-form-input-text.vue';
import ProcessingFormSelect from '../fields/processing-form-select.vue';
import ProcessingFormSelectFromObject from '../fields/processing-form-select-from-object.vue';
import ProcessingFormSelectService from '../fields/processing-form-select-service.vue';
import ProcessingFormText from '../fields/processing-form-text.vue';
import TheProcessingForm from '../the-processing-form.vue';

vi.mock('../../../../app/api/socket/composables/useWebSocketClient', () => ({
	useWebSocketClient: () => ({
		getClient: () => ({
			fileUrlDownload: (id: number) => `https://files/${id}`,
		}),
	}),
}));

vi.mock('@webitel/api-services/api', () => ({
	ServiceCatalogsAPI: {
		getList: () =>
			Promise.resolve({
				items: [],
			}),
	},
}));

// a form left mounted would stay subscribed to the hotkeys of the next test
enableAutoUnmount(afterEach);

const globalStubs = {
	'wt-single-select': true,
	'wt-multi-select': true,
	'wt-input-text': true,
	'wt-datepicker': true,
	'wt-icon': true,
	'wt-hint': true,
	'wt-copy-action': true,
	'wt-icon-btn': true,
	'wt-indicator': true,
	'wt-label': true,
	'wt-load-bar': true,
	'wt-confirm-dialog': true,
	'wt-expansion-panel': true,
	'wt-table': true,
	'wt-intersection-observer': true,
	'wt-search-bar': true,
	'wt-loader': true,
	'wt-tree': true,
	'wt-button': {
		props: [
			'disabled',
			'loading',
		],
		template:
			'<button class="wt-button-stub" :disabled="disabled" :data-loading="loading" @click="$emit(\'click\')"><slot /></button>',
	},
};

let nextId = 1;

type FormAction = () => Promise<object>;

function makeTask(
	form: ProcessingFormData,
	formAction = vi.fn<FormAction>(() => Promise.resolve({})),
) {
	return reactive({
		id: nextId++,
		hasForm: true,
		form,
		formAction,
		componentAction: vi.fn(() => Promise.resolve({})),
	});
}

function mountForm(
	form: ProcessingFormData,
	formAction?: ReturnType<typeof vi.fn<FormAction>>,
) {
	const task = makeTask(form, formAction);
	const wrapper = mount(TheProcessingForm, {
		props: {
			task: task as never,
		},
		global: {
			plugins: [
				createTestingPinia({
					stubActions: false,
					createSpy: vi.fn,
				}),
			],
			stubs: globalStubs,
		},
	});
	return {
		wrapper,
		task,
	};
}

describe('the-processing-form', () => {
	it('dispatches each body element to the matching field component', () => {
		const { wrapper } = mountForm({
			title: '',
			metadata: {
				isInited: true,
			},
			actions: [],
			body: [
				{
					id: 'a',
					value: '',
					view: {
						component: 'wt-select',
						options: [],
					},
				},
				{
					id: 'b',
					value: '',
					view: {
						component: 'wt-input',
					},
				},
				{
					id: 'c',
					value: '',
					view: {
						component: 'wt-datetimepicker',
					},
				},
				{
					id: 'd',
					value: '',
					view: {
						component: 'form-text',
						initialValue: 'Read this first',
					},
				},
				{
					id: 'e',
					value: '',
					view: {
						component: 'form-select-case-status',
						options: [],
					},
				},
				{
					id: 'f',
					value: '',
					view: {
						component: 'form-select-from-object',
						object: {
							source: {
								path: '/objects',
							},
						},
					},
				},
				{
					id: 'g',
					value: '',
					view: {
						component: 'form-i-frame',
						initialValue: 'https://example.com',
					},
				},
				{
					id: 'h',
					value: '',
					view: {
						component: 'form-select-service',
					},
				},
			],
		});

		expect(wrapper.findComponent(ProcessingFormSelect).exists()).toBe(true);
		expect(wrapper.findComponent(ProcessingFormInputText).exists()).toBe(true);
		expect(wrapper.findComponent(ProcessingFormDatetimepicker).exists()).toBe(
			true,
		);
		expect(wrapper.findComponent(ProcessingFormText).exists()).toBe(true);
		expect(wrapper.findComponent(ProcessingFormCaseStatusSelect).exists()).toBe(
			true,
		);
		expect(wrapper.findComponent(ProcessingFormSelectFromObject).exists()).toBe(
			true,
		);
		expect(wrapper.findComponent(ProcessingFormIFrame).exists()).toBe(true);
		expect(wrapper.findComponent(ProcessingFormSelectService).exists()).toBe(
			true,
		);
	});

	it('hands the file field the attempt it uploads against', () => {
		const { wrapper, task } = mountForm({
			title: '',
			metadata: {
				isInited: true,
			},
			actions: [],
			body: [
				{
					id: 'attachments',
					value: '',
					view: {
						component: 'form-file',
						label: 'Attachments',
					},
				},
			],
		});

		expect(wrapper.findComponent(ProcessingFormFile).props('attemptId')).toBe(
			task.id,
		);
	});

	it('knows a table by its element id and sends its row actions to the task', async () => {
		const { wrapper, task } = mountForm({
			title: '',
			metadata: {
				isInited: true,
			},
			actions: [],
			body: [
				{
					id: 'orders',
					value: '',
					view: {
						component: 'form-table',
						table: {
							displayColumns: [],
							source: [],
						},
					},
				},
			],
		});
		const table = wrapper.findComponent(ProcessingFormTable);
		expect(table.props('componentId')).toBe('orders');

		table.vm.$emit('table-action', {
			componentId: 'orders',
			action: 'pick',
			row: {
				id: 7,
			},
		});
		await flushPromises();

		expect(task.componentAction).toHaveBeenCalledWith('orders', 'pick', {
			pick: {
				id: 7,
			},
		});
	});

	it('renders a placeholder for an unsupported field type', () => {
		const { wrapper } = mountForm({
			title: '',
			metadata: {
				isInited: true,
			},
			actions: [],
			body: [
				{
					id: 'x',
					value: '',
					view: {
						component: 'form-not-a-real-field',
					},
				},
			],
		});

		expect(wrapper.find('.the-processing-form__unsupported').exists()).toBe(
			true,
		);
		expect(wrapper.findComponent(ProcessingFormSelect).exists()).toBe(false);
	});

	it('renders a dependent select only while its parent holds parentValue', async () => {
		const { wrapper, task } = mountForm({
			title: '',
			metadata: {},
			actions: [],
			body: [
				{
					id: 'topic',
					value: '',
					view: {
						component: 'wt-select',
						options: [],
					},
				},
				{
					id: 'subtopic',
					value: '',
					view: {
						component: 'wt-select',
						options: [],
						dependsOn: 'topic',
						parentValue: 'support',
					},
				},
				{
					id: 'detail',
					value: '',
					view: {
						component: 'wt-select',
						options: [],
						dependsOn: 'subtopic',
						parentValue: 'sub1',
					},
				},
			],
		});
		const selects = () => wrapper.findAllComponents(ProcessingFormSelect);
		const pick = async (index: number, value: string) => {
			selects()[index].vm.$emit('update:modelValue', value);
			await nextTick();
		};

		expect(selects()).toHaveLength(1);

		await pick(0, 'support');
		expect(selects()).toHaveLength(2);

		await pick(1, 'sub1');
		expect(selects()).toHaveLength(3);

		await pick(0, 'sales');
		expect(selects()).toHaveLength(1);
		expect(task.form.body.map(({ value }) => value)).toEqual([
			'sales',
			'',
			'',
		]);
		expect(wrapper.find('.the-processing-form__unsupported').exists()).toBe(
			false,
		);
	});

	it('renders one action button per form action', () => {
		const { wrapper } = mountForm({
			title: '',
			metadata: {
				isInited: true,
			},
			actions: [
				{
					id: 'ok',
					view: {
						text: 'OK',
					},
				},
				{
					id: 'cancel',
					view: {
						text: 'Cancel',
					},
				},
			],
			body: [],
		});

		expect(wrapper.findAll('.wt-button-stub')).toHaveLength(2);
	});

	it('submits the action when its button is clicked', async () => {
		const { wrapper, task } = mountForm({
			title: '',
			metadata: {
				isInited: true,
			},
			actions: [
				{
					id: 'ok',
					view: {
						text: 'OK',
					},
				},
			],
			body: [
				{
					id: 'note',
					value: 'done',
					view: {
						component: 'wt-input',
					},
				},
			],
		});

		await wrapper.find('.wt-button-stub').trigger('click');

		expect(task.formAction).toHaveBeenCalledWith('ok', {
			note: 'done',
		});
	});

	it('locks every action and spins the clicked one while submitting', async () => {
		const { wrapper } = mountForm(
			{
				title: '',
				metadata: {
					isInited: true,
				},
				actions: [
					{
						id: 'ok',
						view: {
							text: 'OK',
						},
					},
					{
						id: 'cancel',
						view: {
							text: 'Cancel',
						},
					},
				],
				body: [],
			},
			vi.fn<FormAction>(() => new Promise(() => {})),
		);

		await wrapper.findAll('.wt-button-stub')[0].trigger('click');

		const [ok, cancel] = wrapper.findAll('.wt-button-stub');
		expect(ok.attributes('disabled')).toBeDefined();
		expect(cancel.attributes('disabled')).toBeDefined();
		expect(ok.attributes('data-loading')).toBe('true');
		expect(cancel.attributes('data-loading')).toBe('false');
	});

	describe('Alt+1…Alt+9 (WS-164)', () => {
		const mountAttached = () => {
			const task = makeTask({
				title: '',
				metadata: {
					isInited: true,
				},
				actions: [
					{
						id: 'ok',
						view: {
							text: 'OK',
						},
					},
					{
						id: 'cancel',
						view: {
							text: 'Cancel',
						},
					},
				],
				body: [],
			});
			const wrapper = mount(TheProcessingForm, {
				props: {
					task: task as never,
				},
				attachTo: document.body,
				global: {
					plugins: [
						createTestingPinia({
							stubActions: false,
							createSpy: vi.fn,
						}),
					],
					stubs: globalStubs,
				},
			});
			return {
				wrapper,
				task,
			};
		};

		const pressAlt = (code: string) => {
			const event = new KeyboardEvent('keydown', {
				code,
				altKey: true,
				cancelable: true,
			});
			document.body.dispatchEvent(event);
			return event;
		};

		it('puts focus on the action button in that place, without pressing it', () => {
			const { wrapper, task } = mountAttached();
			const [, cancel] = wrapper.findAll('.wt-button-stub');

			pressAlt('Digit2');

			expect(document.activeElement).toBe(cancel.element);
			expect(task.formAction).not.toHaveBeenCalled();
		});

		it('follows the buttons when the next form has fewer of them', async () => {
			const { wrapper, task } = mountAttached();

			task.form = {
				...task.form,
				actions: task.form.actions.filter(({ id }) => id === 'cancel'),
			};
			await nextTick();
			pressAlt('Digit1');

			const [cancel] = wrapper.findAll('.wt-button-stub');
			expect(cancel.text()).toBe('Cancel');
			expect(document.activeElement).toBe(cancel.element);
		});

		it('asks for the focus ring, which a key pressed with Alt does not bring by itself', () => {
			const { wrapper } = mountAttached();
			const [ok] = wrapper.findAll('.wt-button-stub');
			const focus = vi.spyOn(ok.element as HTMLElement, 'focus');

			pressAlt('Digit1');

			expect(focus).toHaveBeenCalledWith({
				focusVisible: true,
			});
		});

		it('does nothing for a number past the last button, but keeps the press', () => {
			mountAttached();
			const before = document.activeElement;

			const event = pressAlt('Digit9');

			expect(document.activeElement).toBe(before);
			expect(event.defaultPrevented).toBe(true);
		});

		it('takes nothing while its tab is hidden under keep-alive, and again once shown', async () => {
			const task = makeTask({
				title: '',
				metadata: {
					isInited: true,
				},
				actions: [
					{
						id: 'ok',
						view: {
							text: 'OK',
						},
					},
				],
				body: [],
			});
			const isFormTabShown = ref(true);
			const OtherTab = defineComponent({
				render: () => h('div'),
			});
			mount(
				defineComponent({
					setup: () => () =>
						h(KeepAlive, () =>
							isFormTabShown.value
								? h(TheProcessingForm, {
										task: task as never,
									})
								: h(OtherTab),
						),
				}),
				{
					attachTo: document.body,
					global: {
						plugins: [
							createTestingPinia({
								stubActions: false,
								createSpy: vi.fn,
							}),
						],
						stubs: globalStubs,
					},
				},
			);

			isFormTabShown.value = false;
			await nextTick();
			expect(pressAlt('Digit1').defaultPrevented).toBe(false);

			isFormTabShown.value = true;
			await nextTick();
			expect(pressAlt('Digit1').defaultPrevented).toBe(true);
			expect(document.activeElement?.textContent).toBe('OK');
		});
	});
});
