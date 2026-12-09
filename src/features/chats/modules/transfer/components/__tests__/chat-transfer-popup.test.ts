import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive, ref } from 'vue';

const transferToAgentMock = vi.fn();
const transferToBotMock = vi.fn();

const agentsStore = reactive({
	dataList: ref<Record<string, unknown>[]>([]),
});
const botsStore = reactive({
	dataList: ref<Record<string, unknown>[]>([]),
});

vi.mock('../../store/chat-transfers', () => ({
	useChatTransfersStore: () => ({
		transferToAgent: (...args: unknown[]) => transferToAgentMock(...args),
		transferToBot: (...args: unknown[]) => transferToBotMock(...args),
	}),
}));

vi.mock('../../../../../../ui/transfer/store/transferAgentsDataList', () => ({
	useTransferAgentsDataListStore: () => agentsStore,
}));

vi.mock('../../store/transferBotsDataList', () => ({
	useTransferBotsDataListStore: () => botsStore,
}));

import TransferAgentsTable from '../../../../../../ui/transfer/components/transfer-agents-table.vue';
import ChatTransferPopup from '../chat-transfer-popup.vue';
import TransferBotsTable from '../transfer-bots-table.vue';

const stubs = {
	TransferAgentsTable: true,
	TransferBotsTable: true,
	'wt-popup': {
		emits: [
			'close',
		],
		template: `<div class="popup">
			<button class="popup-close" @click="$emit('close')" />
			<slot name="title" />
			<slot name="main" />
			<div class="popup-actions"><slot name="actions" /></div>
		</div>`,
	},
	'wt-button': {
		props: [
			'disabled',
			'loading',
		],
		template:
			'<button :disabled="disabled" :data-loading="loading"><slot /></button>',
	},
	'wt-tabs': {
		props: [
			'tabs',
		],
		emits: [
			'change',
		],
		template: `<nav>
			<button
				v-for="tab in tabs"
				:key="tab.value"
				class="tab"
				:data-tab="tab.value"
				@click="$emit('change', tab)"
			>{{ tab.text }}</button>
		</nav>`,
	},
	'wt-search-bar': {
		props: [
			'value',
		],
		emits: [
			'input',
			'search',
		],
		template:
			'<input class="search" :value="value" @input="$emit(\'input\', $event.target.value)" @change="$emit(\'search\', $event.target.value)" />',
	},
};

const mountPopup = () =>
	mount(ChatTransferPopup, {
		props: {
			threadId: 'thread-1',
		},
		global: {
			stubs,
		},
	});

type Wrapper = ReturnType<typeof mountPopup>;

const transferButton = (wrapper: Wrapper) =>
	wrapper.findAll('.popup-actions button')[0];

const cancelButton = (wrapper: Wrapper) =>
	wrapper.findAll('.popup-actions button')[1];

const isDisabled = (wrapper: Wrapper) =>
	transferButton(wrapper).attributes('disabled') !== undefined;

const selectRow = async (
	wrapper: Wrapper,
	table: typeof TransferAgentsTable | typeof TransferBotsTable,
	rowId: string,
) => {
	wrapper.findComponent(table).vm.$emit('update:selectedRowId', rowId);
	await flushPromises();
};

const openTab = async (wrapper: Wrapper, tab: string) => {
	await wrapper.find(`.tab[data-tab="${tab}"]`).trigger('click');
};

describe('chat-transfer-popup', () => {
	beforeEach(() => {
		transferToAgentMock.mockReset();
		transferToAgentMock.mockResolvedValue(true);
		transferToBotMock.mockReset();
		transferToBotMock.mockResolvedValue(true);
		agentsStore.dataList = [
			{
				id: '7',
				name: 'John Doe',
				userId: '42',
			},
			{
				id: '8',
				name: 'No User',
			},
		];
		botsStore.dataList = [
			{
				id: 'c-1',
				name: 'Support bot',
				description: '',
				iss: 'bot-issuer',
				sub: 'bot-1',
			},
		];
	});

	it('lists agents first and bots on the second tab', async () => {
		const wrapper = mountPopup();

		expect(
			wrapper.findAll('.tab').map((tab) => tab.attributes('data-tab')),
		).toEqual([
			'agents',
			'bots',
		]);
		expect(wrapper.findComponent(TransferAgentsTable).exists()).toBe(true);

		await openTab(wrapper, 'bots');

		expect(wrapper.findComponent(TransferBotsTable).exists()).toBe(true);
		expect(wrapper.findComponent(TransferAgentsTable).exists()).toBe(false);
	});

	it('keeps Transfer disabled until a row is picked', async () => {
		const wrapper = mountPopup();
		expect(isDisabled(wrapper)).toBe(true);

		await selectRow(wrapper, TransferAgentsTable, '7');

		expect(isDisabled(wrapper)).toBe(false);
	});

	it('keeps Transfer disabled for an agent without a user', async () => {
		const wrapper = mountPopup();

		await selectRow(wrapper, TransferAgentsTable, '8');

		expect(isDisabled(wrapper)).toBe(true);
	});

	it("transfers to the picked agent's user and closes", async () => {
		const wrapper = mountPopup();
		await selectRow(wrapper, TransferAgentsTable, '7');

		await transferButton(wrapper).trigger('click');
		await flushPromises();

		expect(transferToAgentMock).toHaveBeenCalledWith('thread-1', '42');
		expect(wrapper.emitted('close')).toHaveLength(1);
	});

	it('transfers to the picked bot and closes', async () => {
		const wrapper = mountPopup();
		await openTab(wrapper, 'bots');
		await selectRow(wrapper, TransferBotsTable, 'c-1');

		await transferButton(wrapper).trigger('click');
		await flushPromises();

		expect(transferToBotMock).toHaveBeenCalledWith(
			'thread-1',
			botsStore.dataList[0],
		);
		expect(transferToAgentMock).not.toHaveBeenCalled();
		expect(wrapper.emitted('close')).toHaveLength(1);
	});

	it('stays open with the pick when the transfer is refused', async () => {
		transferToAgentMock.mockResolvedValue(false);
		const wrapper = mountPopup();
		await selectRow(wrapper, TransferAgentsTable, '7');

		await transferButton(wrapper).trigger('click');
		await flushPromises();

		expect(wrapper.emitted('close')).toBeUndefined();
		expect(isDisabled(wrapper)).toBe(false);
	});

	it('drops the pick when the tab changes', async () => {
		const wrapper = mountPopup();
		await selectRow(wrapper, TransferAgentsTable, '7');

		await openTab(wrapper, 'bots');
		await openTab(wrapper, 'agents');

		expect(isDisabled(wrapper)).toBe(true);
	});

	it('drops the pick on a new search', async () => {
		const wrapper = mountPopup();
		await selectRow(wrapper, TransferAgentsTable, '7');

		await wrapper.find('.search').setValue('jane');
		await wrapper.find('.search').trigger('change');

		expect(isDisabled(wrapper)).toBe(true);
		expect(wrapper.findComponent(TransferAgentsTable).props('search')).toBe(
			'jane',
		);
	});

	it('closes on Cancel without transferring', async () => {
		const wrapper = mountPopup();
		await selectRow(wrapper, TransferAgentsTable, '7');

		await cancelButton(wrapper).trigger('click');

		expect(wrapper.emitted('close')).toHaveLength(1);
		expect(transferToAgentMock).not.toHaveBeenCalled();
	});
});
