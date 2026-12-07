import { mount } from '@vue/test-utils';
import type { WebitelContactsContact } from '@webitel/api-services/gen/models';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref, toRaw } from 'vue';
import { type Call, CallActions, CallDirection } from 'webitel-sdk';

vi.mock('@webitel/ui-sdk/components', () => ({
	WtButton: {
		name: 'WtButton',
		emits: [
			'click',
		],
		template: '<button @click="$emit(\'click\')"><slot /></button>',
	},
}));

vi.mock(
	'../../../../../features/calls/modules/info/components/call-info-panel/call-info-panel.vue',
	() => ({
		default: {
			name: 'CallInfoPanel',
			props: [
				'content',
			],
			template: '<div class="call-info-panel-stub" />',
		},
	}),
);

const identification = {
	contacts: ref<WebitelContactsContact[]>([]),
	isLoading: ref(false),
	isContactHidden: ref(false),
	isLinkedContactUnavailable: ref(false),
	selectContact: vi.fn(),
	reloadContact: vi.fn(),
};
let identifiedCall: (() => Call) | undefined;

// the identification itself is covered by the composable's own tests
vi.mock(
	'../../../../../features/calls/modules/contact/composables/useCallContact',
	() => ({
		useCallContact: (call: () => Call) => {
			identifiedCall = call;
			return identification;
		},
	}),
);

vi.mock('../../../components/contact/contact-identification.vue', () => ({
	default: {
		name: 'ContactIdentification',
		props: [
			'contacts',
			'isLoading',
			'isLinkedContactUnavailable',
			'canSelect',
			'canAddCommunication',
		],
		emits: [
			'select',
			'changed',
		],
		template:
			'<div class="contact-identification-stub"><slot name="actions" /></div>',
	},
}));

vi.mock('../../../components/contact/contact-create-form.vue', () => ({
	default: {
		name: 'ContactCreateForm',
		emits: [
			'cancel',
		],
		template: '<div class="contact-create-form-stub" />',
	},
}));

import TheCallPanel from '../the-call-panel.vue';

const buildCall = (overrides: Record<string, unknown> = {}) =>
	({
		id: 'call-1',
		direction: CallDirection.Inbound,
		from: {
			type: 'dest',
			number: '+12023417842',
		},
		to: {
			type: 'user',
			number: '1001',
		},
		hideNumber: false,
		queue: {
			queue_name: 'Sales',
		},
		createdAt: 1_700_000_000_000,
		answeredAt: 1_700_000_015_000,
		state: CallActions.Active,
		...overrides,
	}) as unknown as Call;

const call = buildCall();

const mountPanel = (panelCall: Call = call) =>
	mount(TheCallPanel, {
		props: {
			call: panelCall,
		},
	});

const findIdentification = (wrapper: ReturnType<typeof mountPanel>) =>
	wrapper.findComponent({
		name: 'ContactIdentification',
	});

const findCreateForm = (wrapper: ReturnType<typeof mountPanel>) =>
	wrapper.findComponent({
		name: 'ContactCreateForm',
	});

const findCreateButton = (wrapper: ReturnType<typeof mountPanel>) =>
	wrapper.findComponent({
		name: 'WtButton',
	});

describe('the-call-panel', () => {
	beforeEach(() => {
		identification.contacts.value = [];
		identification.isLoading.value = false;
		identification.isContactHidden.value = false;
		identification.isLinkedContactUnavailable.value = false;
		identifiedCall = undefined;
		identification.selectContact.mockClear();
	});

	it('shows the info of the given call', () => {
		const wrapper = mountPanel();

		expect(
			wrapper
				.findComponent({
					name: 'CallInfoPanel',
				})
				.props('content'),
		).toMatchObject({
			direction: CallDirection.Inbound,
			from: '+12023417842',
			queueName: 'Sales',
		});
	});

	it('identifies the contact of the given call', () => {
		mountPanel();

		expect(toRaw(identifiedCall?.())).toBe(call);
	});

	it('passes the identification result to the block', async () => {
		const wrapper = mountPanel();

		identification.contacts.value = [
			{
				id: '15',
			},
			{
				id: '16',
			},
		];
		identification.isLoading.value = true;
		await nextTick();

		const block = findIdentification(wrapper);
		expect(block.props('contacts')).toEqual([
			{
				id: '15',
			},
			{
				id: '16',
			},
		]);
		expect(block.props('isLoading')).toBe(true);
	});

	it('tells the block the linked contact failed to load (WS-186)', async () => {
		const wrapper = mountPanel();

		identification.isLinkedContactUnavailable.value = true;
		await nextTick();

		expect(
			findIdentification(wrapper).props('isLinkedContactUnavailable'),
		).toBe(true);
	});

	it('shows neither the block nor CREATE when the contact is hidden', () => {
		identification.isContactHidden.value = true;
		const wrapper = mountPanel();

		expect(findIdentification(wrapper).exists()).toBe(false);
		expect(findCreateButton(wrapper).exists()).toBe(false);
	});

	it.each([
		CallActions.Active,
		CallActions.Hold,
	])('offers CREATE while the call is %s', (state) => {
		const wrapper = mountPanel(
			buildCall({
				state,
			}),
		);

		expect(findCreateButton(wrapper).text()).toBe('reusable.create');
	});

	it.each([
		CallActions.Ringing,
		CallActions.Hangup,
	])('does not offer CREATE when the call is %s', (state) => {
		const wrapper = mountPanel(
			buildCall({
				state,
			}),
		);

		expect(findCreateButton(wrapper).exists()).toBe(false);
	});

	it('replaces the contact block with the create form, keeping the call info', async () => {
		const wrapper = mountPanel();

		await findCreateButton(wrapper).trigger('click');

		expect(findCreateForm(wrapper).exists()).toBe(true);
		expect(findIdentification(wrapper).exists()).toBe(false);
		expect(findCreateButton(wrapper).exists()).toBe(false);
		expect(wrapper.find('.call-info-panel-stub').exists()).toBe(true);
	});

	it('returns to the contact block when the form is cancelled', async () => {
		const wrapper = mountPanel();
		await findCreateButton(wrapper).trigger('click');

		findCreateForm(wrapper).vm.$emit('cancel');
		await nextTick();

		expect(findCreateForm(wrapper).exists()).toBe(false);
		expect(findIdentification(wrapper).exists()).toBe(true);
	});

	it('closes the create form when another call is opened', async () => {
		const wrapper = mountPanel();
		await findCreateButton(wrapper).trigger('click');

		await wrapper.setProps({
			call: buildCall({
				id: 'call-2',
			}),
		});

		expect(findCreateForm(wrapper).exists()).toBe(false);
		expect(findIdentification(wrapper).exists()).toBe(true);
	});

	it.each([
		CallActions.Active,
		CallActions.Hold,
	])('lets the agent select a contact while the call is %s', (state) => {
		const wrapper = mountPanel(
			buildCall({
				state,
			}),
		);

		expect(findIdentification(wrapper).props('canSelect')).toBe(true);
	});

	it.each([
		CallActions.Ringing,
		CallActions.Hangup,
	])('does not let the agent select a contact when the call is %s', (state) => {
		const wrapper = mountPanel(
			buildCall({
				state,
			}),
		);

		expect(findIdentification(wrapper).props('canSelect')).toBe(false);
	});

	it.each([
		CallActions.Active,
		CallActions.Hold,
	])('lets the agent add phones and emails while the call is %s (WS-195)', (state) => {
		const wrapper = mountPanel(
			buildCall({
				state,
			}),
		);

		expect(findIdentification(wrapper).props('canAddCommunication')).toBe(true);
	});

	it.each([
		CallActions.Ringing,
		CallActions.Hangup,
	])('does not let the agent add phones and emails when the call is %s (WS-195)', (state) => {
		const wrapper = mountPanel(
			buildCall({
				state,
			}),
		);

		expect(findIdentification(wrapper).props('canAddCommunication')).toBe(
			false,
		);
	});

	it('links the contact selected in the block', () => {
		const wrapper = mountPanel();

		findIdentification(wrapper).vm.$emit('select', '16');

		expect(identification.selectContact).toHaveBeenCalledWith('16');
	});

	it('reloads the contact the card changed in the block (WS-186)', () => {
		const wrapper = mountPanel();

		findIdentification(wrapper).vm.$emit('changed', '16');

		expect(identification.reloadContact).toHaveBeenCalledWith('16');
	});
});
