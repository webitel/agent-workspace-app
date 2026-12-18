import { createTestingPinia } from '@pinia/testing';
import { flushPromises, mount } from '@vue/test-utils';
import { FormatDateMode } from '@webitel/ui-sdk/enums';
import { formatDate } from '@webitel/ui-sdk/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive, ref } from 'vue';
import { ChatChannelType } from '../../../../../../../features/chats/enums/ChatChannelType.enum';
import type { ActiveChatRow } from '../api/activeChatsApiModule';

/**
 * Stand-in for the ui-datalist table store: only the state and actions
 * the table reads, so the test covers our logic, not createTableStore
 */
const createStore = () => {
	let finishInitialize: () => void = () => {};

	const store = reactive({
		dataList: ref<ActiveChatRow[]>([]),
		shownHeaders: ref<
			{
				value: string;
			}[]
		>([]),
		next: ref(true),
		isLoading: ref(false),
		initialize: vi.fn(
			() =>
				new Promise<void>((resolve) => {
					finishInitialize = resolve;
				}),
		),
		appendToDataList: vi.fn(),
		updateSort: vi.fn(),
		columnResize: vi.fn(),
		columnReorder: vi.fn(),
	});

	return {
		store,
		finishInitialize: async () => {
			finishInitialize();
			await flushPromises();
		},
	};
};

let mockStore: ReturnType<typeof createStore>['store'];

vi.mock('../store/active-chats', () => ({
	useActiveChatsDataListStore: () => mockStore,
}));

const openChatMock = vi.fn();
vi.mock('../../../../../../../features/chats/store/chats', () => ({
	useChatsStore: () => ({
		openChat: openChatMock,
	}),
}));

const selectContactOrUnknownMock = vi.fn();
vi.mock('../../../../../../sidebar/store/sidebar-selection', () => ({
	useSidebarSelectionStore: () => ({
		selectContactOrUnknown: selectContactOrUnknownMock,
	}),
}));

vi.mock('@webitel/ui-sdk/components', () => ({
	WtTable: {
		name: 'WtTable',
		props: [
			'data',
			'headers',
			'selectable',
			'onLoading',
		],
		emits: [
			'sort',
			'column-resize',
			'column-reorder',
		],
		template: `<table>
			<tr v-for="item in data" :key="item.id" class="row">
				<td v-for="header in headers" :class="'cell-' + header.value">
					<slot :name="header.value" :item="item" />
				</td>
				<td class="cell-actions"><slot name="actions" :item="item" /></td>
			</tr>
		</table>`,
	},
}));

import ActiveChatsTable from '../active-chats-table.vue';

const stubs = {
	'wt-icon-btn': {
		name: 'WtIconBtn',
		props: [
			'icon',
		],
		emits: [
			'click',
		],
		template: '<button class="chat-btn" @click="$emit(\'click\')" />',
	},
	UsernameTableCell: {
		name: 'UsernameTableCell',
		props: [
			'name',
			'clickable',
		],
		emits: [
			'click',
		],
		template: '<button class="username-cell" @click="$emit(\'click\')" />',
	},
	ChatSourceTableCell: {
		name: 'ChatSourceTableCell',
		props: [
			'type',
			'name',
		],
		template: '<div class="source-cell" />',
	},
};

const mountTable = () =>
	mount(ActiveChatsTable, {
		global: {
			plugins: [
				createTestingPinia({
					createSpy: vi.fn,
				}),
			],
			stubs,
		},
	});

const STARTED_AT = 1790947707140;

const chat: ActiveChatRow = {
	id: '1',
	name: 'John Doe',
	username: 'john',
	source: 'Support bot',
	sourceType: ChatChannelType.ThreadChannelTypeTelegramBot,
	queue: 'Support',
	message: 'Hello',
	startedAt: STARTED_AT,
	duration: 65,
	crmContactId: 'contact-7',
};

const showColumns = (...values: string[]) => {
	mockStore.shownHeaders = values.map((value) => ({
		value,
	}));
};

const tableOf = (wrapper: ReturnType<typeof mountTable>) =>
	wrapper.findComponent({
		name: 'WtTable',
	});

const onLoadingOf = (wrapper: ReturnType<typeof mountTable>) =>
	tableOf(wrapper).props('onLoading') as () => Promise<void>;

describe('active-chats-table', () => {
	let finishInitialize: () => Promise<void>;

	beforeEach(() => {
		openChatMock.mockClear();
		selectContactOrUnknownMock.mockClear();
		({ store: mockStore, finishInitialize } = createStore());
	});

	it('initializes the store on mount', () => {
		mountTable();

		expect(mockStore.initialize).toHaveBeenCalledTimes(1);
	});

	describe('loading the next page on scroll', () => {
		it('waits until the store is initialized', async () => {
			const wrapper = mountTable();

			await onLoadingOf(wrapper)();

			expect(mockStore.appendToDataList).not.toHaveBeenCalled();
		});

		it('appends the next page once initialized', async () => {
			const wrapper = mountTable();
			await finishInitialize();

			await onLoadingOf(wrapper)();

			expect(mockStore.appendToDataList).toHaveBeenCalledTimes(1);
		});

		it('skips while a page is already loading', async () => {
			const wrapper = mountTable();
			await finishInitialize();
			mockStore.isLoading = true;

			await onLoadingOf(wrapper)();

			expect(mockStore.appendToDataList).not.toHaveBeenCalled();
		});

		it('skips when there are no more pages', async () => {
			const wrapper = mountTable();
			await finishInitialize();
			mockStore.next = false;

			await onLoadingOf(wrapper)();

			expect(mockStore.appendToDataList).not.toHaveBeenCalled();
		});
	});

	describe('cells', () => {
		beforeEach(() => {
			mockStore.dataList = [
				chat,
			];
		});

		it('shows the client name with an avatar', () => {
			showColumns('name');

			const wrapper = mountTable();

			expect(
				wrapper
					.findComponent({
						name: 'UsernameTableCell',
					})
					.props('name'),
			).toBe('John Doe');
		});

		it("opens the CRM contact picked for the thread when the client's name is clicked", async () => {
			showColumns('name');
			const wrapper = mountTable();

			await wrapper.find('.username-cell').trigger('click');

			expect(selectContactOrUnknownMock).toHaveBeenCalledExactlyOnceWith(
				'contact-7',
			);
		});

		it('opens an unknown contact for a thread with no CRM contact', async () => {
			showColumns('name');
			mockStore.dataList = [
				{
					...chat,
					crmContactId: undefined,
				},
			];
			const wrapper = mountTable();

			await wrapper.find('.username-cell').trigger('click');

			expect(selectContactOrUnknownMock).toHaveBeenCalledExactlyOnceWith(
				undefined,
			);
		});

		it("shows the source as the channel's type and the gate's name", () => {
			showColumns('source');

			const wrapper = mountTable();

			expect(
				wrapper
					.findComponent({
						name: 'ChatSourceTableCell',
					})
					.props(),
			).toEqual({
				type: ChatChannelType.ThreadChannelTypeTelegramBot,
				name: 'Support bot',
			});
		});

		it('formats the start date', () => {
			showColumns('startedAt');

			const wrapper = mountTable();

			expect(wrapper.find('.cell-startedAt').text()).toBe(
				formatDate(STARTED_AT, FormatDateMode.DATETIME),
			);
		});

		it('formats the duration', () => {
			showColumns('duration');

			const wrapper = mountTable();

			expect(wrapper.find('.cell-duration').text()).toBe('00:01:05');
		});

		it('leaves the start and the duration empty for a thread the agent is not a member of', () => {
			showColumns('startedAt', 'duration');
			mockStore.dataList = [
				{
					...chat,
					startedAt: undefined,
					duration: undefined,
				},
			];

			const wrapper = mountTable();

			expect(wrapper.find('.cell-startedAt').text()).toBe('');
			expect(wrapper.find('.cell-duration').text()).toBe('');
		});

		it('shows the chat action in every row', () => {
			mockStore.dataList = [
				chat,
				{
					...chat,
					id: '2',
				},
			];

			const wrapper = mountTable();
			const buttons = wrapper.findAllComponents({
				name: 'WtIconBtn',
			});

			expect(buttons).toHaveLength(2);
			expect(buttons[0].props('icon')).toBe('ws-chat');
		});

		it('opens the chat of the row when its chat action is clicked', async () => {
			mockStore.dataList = [
				chat,
				{
					...chat,
					id: '2',
				},
			];
			const wrapper = mountTable();

			await wrapper.findAll('.chat-btn')[1].trigger('click');

			expect(openChatMock).toHaveBeenCalledExactlyOnceWith('2');
		});
	});

	describe('table events', () => {
		it('passes sorting to the store', () => {
			const wrapper = mountTable();

			tableOf(wrapper).vm.$emit('sort', 'column', 'order');

			expect(mockStore.updateSort).toHaveBeenCalledWith('column', 'order');
		});

		// the checkboxes serve bulk transfer and close, which are not built yet
		it('offers no row selection', () => {
			const wrapper = mountTable();

			expect(tableOf(wrapper).props('selectable')).toBe(false);
		});

		it('passes column resize and reorder to the store', () => {
			const wrapper = mountTable();

			tableOf(wrapper).vm.$emit('column-resize', 'resize-event');
			tableOf(wrapper).vm.$emit('column-reorder', 'reorder-event');

			expect(mockStore.columnResize).toHaveBeenCalledWith('resize-event');
			expect(mockStore.columnReorder).toHaveBeenCalledWith('reorder-event');
		});
	});
});
