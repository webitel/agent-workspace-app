import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';

const route = reactive({
	params: {
		callId: 'call-1',
	},
});

vi.mock('vue-router', () => ({
	useRoute: () => route,
}));

type FakeCall = ReturnType<typeof makeCall>;
const callsById = reactive<Record<string, FakeCall>>({});

// The real calls store pulls the socket client and offers in; the window only
// needs the id -> call lookup.
vi.mock('../../../../../../features/calls/store/calls', () => ({
	useCallsStore: () => ({
		getCallById: (id: string) => callsById[id],
	}),
}));

vi.mock('@webitel/ui-sdk/components', () => ({
	WtDivider: {
		name: 'WtDivider',
		template: '<hr />',
	},
	WtTabs: {
		name: 'WtTabs',
		props: [
			'current',
			'tabs',
		],
		emits: [
			'change',
		],
		template: '<nav class="wt-tabs-stub" />',
	},
}));

vi.mock(
	'../../../../../../features/processing/components/the-processing-form.vue',
	() => ({
		default: {
			name: 'TheProcessingForm',
			props: [
				'task',
			],
			template: '<div class="processing-form-stub" />',
		},
	}),
);

vi.mock(
	'../../../../../../features/processing/components/the-reporting.vue',
	() => ({
		default: {
			name: 'TheReporting',
			props: [
				'task',
			],
			template: '<div class="reporting-stub" />',
		},
	}),
);

vi.mock(
	'../../../../../../features/calls/modules/info/components/call-info/call-info.vue',
	() => ({
		default: {
			name: 'CallInfo',
			props: [
				'call',
			],
			template: '<div class="info-stub" />',
		},
	}),
);

vi.mock(
	'../../../../../../features/calls/components/call-top-bar/call-top-bar.vue',
	() => ({
		default: {
			name: 'CallTopBar',
			props: [
				'call',
			],
			emits: [
				'transfer',
			],
			template:
				'<div class="top-bar-stub"><button class="transfer" @click="$emit(\'transfer\')" /></div>',
		},
	}),
);

vi.mock('../../../../components/sidebar-toggle-btn.vue', () => ({
	default: {
		name: 'SidebarToggleBtn',
		template: '<button class="sidebar-toggle-btn-stub" />',
	},
}));

import { useCallTransferPopupStore } from '../../../../../call/modules/transfer/store/callTransferPopup';
import TheCallWindow from '../the-call-window.vue';

let nextId = 1;

const makeForm = () => ({
	metadata: {
		isInited: true,
	},
	actions: [],
	body: [],
});

function makeTask({ withForm = false, state = 'bridged' } = {}) {
	return reactive({
		id: nextId++,
		hasForm: withForm,
		state,
		form: withForm ? makeForm() : null,
	});
}

function makeCall(
	id: string,
	task: ReturnType<typeof makeTask> | null,
	{ allowReporting = false } = {},
) {
	return reactive({
		id,
		task,
		allowReporting,
	});
}

const mountWindow = () =>
	mount(TheCallWindow, {
		global: {
			plugins: [
				createTestingPinia({
					stubActions: false,
					createSpy: vi.fn,
				}),
			],
		},
	});

type StripTab = {
	value: string;
	text: string;
	disabled?: boolean;
};

const tabsOf = (wrapper: ReturnType<typeof mountWindow>) =>
	wrapper
		.findComponent({
			name: 'WtTabs',
		})
		.props('tabs') as StripTab[];

const tabValues = (wrapper: ReturnType<typeof mountWindow>) =>
	tabsOf(wrapper).map((tab) => tab.value);

const selectTab = async (
	wrapper: ReturnType<typeof mountWindow>,
	value: string,
) => {
	const tab = tabsOf(wrapper).find((candidate) => candidate.value === value);
	wrapper
		.findComponent({
			name: 'WtTabs',
		})
		.vm.$emit('change', tab);
	await nextTick();
};

const showsForm = (wrapper: ReturnType<typeof mountWindow>) =>
	wrapper.find('.processing-form-stub').exists();

const showsReporting = (wrapper: ReturnType<typeof mountWindow>) =>
	wrapper.find('.reporting-stub').exists();

describe('the-call-window', () => {
	beforeEach(() => {
		route.params.callId = 'call-1';
		for (const key of Object.keys(callsById)) delete callsById[key];
	});

	it('opens the transfer popup for its call when the top bar asks to transfer', async () => {
		callsById['call-1'] = makeCall('call-1', makeTask());
		const wrapper = mountWindow();

		await wrapper.find('.transfer').trigger('click');

		expect(useCallTransferPopupStore().transferCallId).toBe('call-1');
	});

	it('opens on Info, with no post-processing tab while there is no form', () => {
		const call = makeCall('call-1', makeTask());
		callsById['call-1'] = call;

		const wrapper = mountWindow();

		expect(tabValues(wrapper)).toEqual([
			'info',
			'interaction',
			'screenshots',
			'contact',
			'iframe',
		]);
		const info = wrapper.findComponent({
			name: 'CallInfo',
		});
		expect(info.exists()).toBe(true);
		expect(info.props('call')).toStrictEqual(call);
		expect(wrapper.find('.top-bar-stub').exists()).toBe(true);
	});

	it('has the sidebar toggle in the tabs toolbar', () => {
		callsById['call-1'] = makeCall('call-1', makeTask());

		const wrapper = mountWindow();

		expect(
			wrapper
				.find('.the-call-window__toolbar .sidebar-toggle-btn-stub')
				.exists(),
		).toBe(true);
	});

	it('labels the tabs from the locale', () => {
		callsById['call-1'] = makeCall(
			'call-1',
			makeTask({
				withForm: true,
			}),
		);

		const wrapper = mountWindow();

		expect(tabsOf(wrapper).map((tab) => tab.text)).toEqual([
			'ui.processing.postProcessing.title',
			'ui.reusable.info',
			'ui.reusable.interactions',
			'objects.screenshots',
			'objects.contact',
			'ui.pages.calls.tabs.iframe',
		]);
	});

	it('shows Info alone for a call with no task', () => {
		callsById['call-1'] = makeCall('call-1', null);

		const wrapper = mountWindow();

		expect(tabValues(wrapper)).toEqual([
			'info',
			'interaction',
			'screenshots',
			'contact',
			'iframe',
		]);
		expect(wrapper.find('.info-stub').exists()).toBe(true);
	});

	it('renders nothing for a call the SDK no longer keeps', () => {
		const wrapper = mountWindow();

		expect(wrapper.find('.the-call-window').exists()).toBe(false);
	});

	it('marks the tabs whose content is not built yet as disabled, and ignores selecting them', async () => {
		callsById['call-1'] = makeCall('call-1', makeTask());
		const wrapper = mountWindow();

		expect(
			tabsOf(wrapper)
				.filter((tab) => tab.disabled)
				.map((tab) => tab.value),
		).toEqual([
			'interaction',
			'screenshots',
			'contact',
			'iframe',
		]);

		for (const value of [
			'interaction',
			'screenshots',
			'contact',
			'iframe',
		]) {
			await selectTab(wrapper, value);
			expect(wrapper.find('.info-stub').exists()).toBe(true);
		}
	});

	it('adds the post-processing tab when a form arrives mid-call, without switching to it', async () => {
		const task = makeTask();
		callsById['call-1'] = makeCall('call-1', task);
		const wrapper = mountWindow();

		task.hasForm = true;
		task.form = makeForm();
		await nextTick();

		expect(tabValues(wrapper)).toEqual([
			'processing',
			'info',
			'interaction',
			'screenshots',
			'contact',
			'iframe',
		]);
		expect(showsForm(wrapper)).toBe(false);

		await selectTab(wrapper, 'processing');
		expect(showsForm(wrapper)).toBe(true);
	});

	it('picks up a task the SDK attaches after the call', async () => {
		const call = makeCall('call-1', null);
		callsById['call-1'] = call;
		const wrapper = mountWindow();

		call.task = makeTask({
			withForm: true,
		});
		await nextTick();

		expect(tabValues(wrapper)).toContain('processing');
	});

	it('switches to the form when the call hangs up with one waiting', async () => {
		const task = makeTask({
			withForm: true,
		});
		callsById['call-1'] = makeCall('call-1', task);
		const wrapper = mountWindow();
		expect(showsForm(wrapper)).toBe(false);

		task.state = 'processing';
		await nextTick();

		expect(showsForm(wrapper)).toBe(true);
		expect(wrapper.find('.top-bar-stub').exists()).toBe(true);
	});

	it('opens a call already in post-processing on its form', async () => {
		callsById['call-1'] = makeCall('call-1', makeTask());
		callsById['call-2'] = makeCall(
			'call-2',
			makeTask({
				withForm: true,
				state: 'processing',
			}),
		);
		const wrapper = mountWindow();

		route.params.callId = 'call-2';
		await nextTick();

		expect(showsForm(wrapper)).toBe(true);
	});

	it('falls back to Info once the form is gone', async () => {
		const task = makeTask({
			withForm: true,
			state: 'processing',
		});
		callsById['call-1'] = makeCall('call-1', task);
		const wrapper = mountWindow();
		expect(showsForm(wrapper)).toBe(true);

		task.form = null;
		await nextTick();

		expect(showsForm(wrapper)).toBe(false);
		expect(wrapper.find('.info-stub').exists()).toBe(true);
		expect(tabValues(wrapper)).not.toContain('processing');
	});

	describe('Reporting (a queue with post-processing and no form)', () => {
		it('adds the post-processing tab once the call allows reporting, without switching to it', async () => {
			const call = makeCall('call-1', makeTask());
			callsById['call-1'] = call;
			const wrapper = mountWindow();
			expect(tabValues(wrapper)).not.toContain('processing');

			call.allowReporting = true;
			await nextTick();

			expect(tabValues(wrapper)[0]).toBe('processing');
			expect(showsReporting(wrapper)).toBe(false);

			await selectTab(wrapper, 'processing');
			expect(showsReporting(wrapper)).toBe(true);
			expect(
				wrapper
					.findComponent({
						name: 'TheReporting',
					})
					.props('task'),
			).toStrictEqual(call.task);
		});

		it('switches to Reporting when the call hangs up', async () => {
			const task = makeTask();
			callsById['call-1'] = makeCall('call-1', task, {
				allowReporting: true,
			});
			const wrapper = mountWindow();
			expect(showsReporting(wrapper)).toBe(false);

			task.state = 'processing';
			await nextTick();

			expect(showsReporting(wrapper)).toBe(true);
		});

		it('opens a call already in post-processing on Reporting', () => {
			callsById['call-1'] = makeCall(
				'call-1',
				makeTask({
					state: 'processing',
				}),
				{
					allowReporting: true,
				},
			);

			const wrapper = mountWindow();

			expect(showsReporting(wrapper)).toBe(true);
		});

		it('waits for the form of a queue with a schema rather than offering Reporting', () => {
			const task = makeTask({
				state: 'processing',
			});
			task.hasForm = true;
			callsById['call-1'] = makeCall('call-1', task, {
				allowReporting: true,
			});

			const wrapper = mountWindow();

			expect(tabValues(wrapper)).not.toContain('processing');
			expect(showsReporting(wrapper)).toBe(false);
		});

		it('shows the form instead of Reporting when the call has one', () => {
			callsById['call-1'] = makeCall(
				'call-1',
				makeTask({
					withForm: true,
					state: 'processing',
				}),
				{
					allowReporting: true,
				},
			);

			const wrapper = mountWindow();

			expect(showsForm(wrapper)).toBe(true);
			expect(showsReporting(wrapper)).toBe(false);
		});
	});
});
