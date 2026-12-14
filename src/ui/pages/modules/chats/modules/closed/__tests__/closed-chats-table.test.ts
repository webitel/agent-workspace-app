import { createTestingPinia } from '@pinia/testing';
import { flushPromises, mount } from '@vue/test-utils';
import { FormatDateMode } from '@webitel/ui-sdk/enums';
import { formatDate } from '@webitel/ui-sdk/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive, ref } from 'vue';
import { ChatChannelType } from '../../../../../../../features/chats/enums/ChatChannelType.enum';
import type { ClosedChatRow } from '../api/closedChatsApiModule';

/**
 * Stand-in for the ui-datalist table store: only the state and actions
 * the table reads, so the test covers our logic, not createTableStore
 */
const createStore = () => {
	let finishInitialize: () => void = () => {};

	const store = reactive({
		dataList: ref<ClosedChatRow[]>([]),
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

vi.mock('../store/closed-chats', () => ({
	useClosedChatsDataListStore: () => mockStore,
}));

const mockCreateLeftThread = vi.fn();
const mockSeedClosedChat = vi.fn();
const mockOpenChat = vi.fn();
const order: string[] = [];

vi.mock('@webitel/chat-web-sdk', () => ({
	createLeftThread: (...args: unknown[]) => {
		order.push('createLeftThread');
		return mockCreateLeftThread(...args);
	},
}));

vi.mock('../../../../../../../features/chats/api/chatSdk', () => ({
	serviceConfig: 'service-config',
}));

vi.mock(
	'../../../../../../../features/chats/modules/closed/store/closed-chat',
	() => ({
		seedClosedChat: (...args: unknown[]) => {
			order.push('seedClosedChat');
			return mockSeedClosedChat(...args);
		},
	}),
);

vi.mock('../../../../../../../features/chats/store/chats', () => ({
	useChatsStore: () => ({
		openChat: (...args: unknown[]) => {
			order.push('openChat');
			return mockOpenChat(...args);
		},
	}),
}));

const mockSelectContactOrUnknown = vi.fn();

vi.mock('../../../../../../sidebar/store/sidebar-selection', () => ({
	useSidebarSelectionStore: () => ({
		selectContactOrUnknown: mockSelectContactOrUnknown,
	}),
}));

vi.mock('@webitel/ui-sdk/components', () => ({
	WtTable: {
		name: 'WtTable',
		props: {
			data: Array,
			headers: Array,
			selectable: Boolean,
			onLoading: Function,
			sortable: {
				type: Boolean,
				default: false,
			},
		},
		emits: [
			'sort',
			'column-resize',
			'column-reorder',
		],
		template: `<table>
			<tr v-for="item in data" :key="item.id" class="row">
				<td v-for="header in headers" :class="'cell-' + header.value">
					<slot :name="header.value" :item="item">{{ 'plain:' + item[header.value] }}</slot>
				</td>
				<td class="cell-actions"><slot name="actions" :item="item" /></td>
			</tr>
		</table>`,
	},
}));

import ClosedChatsTable from '../closed-chats-table.vue';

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
	mount(ClosedChatsTable, {
		global: {
			plugins: [
				createTestingPinia({
					createSpy: vi.fn,
				}),
			],
			stubs,
		},
	});

// one membership period of thread-1
const chat = {
	id: 'period-1',
	threadId: 'thread-1',
	name: 'John Doe',
	username: 'john',
	source: 'Support bot',
	sourceType: ChatChannelType.ThreadChannelTypeTelegramBot,
	queue: 'Support',
	message: '',
	crmContactId: 'contact-7',
	thread: {
		id: 'thread-1',
	},
} as ClosedChatRow;

const showColumns = (...values: string[]) => {
	mockStore.shownHeaders = values.map((value) => ({
		value,
	}));
};

const tableOf = (wrapper: ReturnType<typeof mountTable>) =>
	wrapper.findComponent({
		name: 'WtTable',
	});

describe('closed-chats-table', () => {
	let finishInitialize: () => Promise<void>;

	beforeEach(() => {
		({ store: mockStore, finishInitialize } = createStore());
		mockCreateLeftThread.mockReset();
		mockSeedClosedChat.mockReset();
		mockOpenChat.mockReset();
		mockSelectContactOrUnknown.mockReset();
		order.length = 0;
	});

	it('initializes the store on mount', () => {
		mountTable();

		expect(mockStore.initialize).toHaveBeenCalledTimes(1);
	});

	describe('loading the next page on scroll', () => {
		it('waits until the store is initialized', async () => {
			const wrapper = mountTable();

			await (tableOf(wrapper).props('onLoading') as () => Promise<void>)();

			expect(mockStore.appendToDataList).not.toHaveBeenCalled();
		});

		it('appends the next page once initialized', async () => {
			const wrapper = mountTable();
			await finishInitialize();

			await (tableOf(wrapper).props('onLoading') as () => Promise<void>)();

			expect(mockStore.appendToDataList).toHaveBeenCalledTimes(1);
		});
	});

	describe('cells', () => {
		beforeEach(() => {
			mockStore.dataList = [
				chat,
			];
		});

		it('shows the client name with an avatar, clickable', () => {
			showColumns('name');

			const wrapper = mountTable();
			const cell = wrapper.findComponent({
				name: 'UsernameTableCell',
			});

			expect(cell.props('name')).toBe('John Doe');
			expect(cell.props('clickable')).toBe(true);
		});

		it("opens the CRM contact picked for the thread when the client's name is clicked", async () => {
			showColumns('name');
			const wrapper = mountTable();

			await wrapper.find('.username-cell').trigger('click');

			expect(mockSelectContactOrUnknown).toHaveBeenCalledExactlyOnceWith(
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

			expect(mockSelectContactOrUnknown).toHaveBeenCalledExactlyOnceWith(
				undefined,
			);
		});

		it('leaves the name not clickable in a period where the client wrote nothing', () => {
			showColumns('name');
			mockStore.dataList = [
				{
					...chat,
					name: '',
				},
			];

			const wrapper = mountTable();

			expect(
				wrapper
					.findComponent({
						name: 'UsernameTableCell',
					})
					.props('clickable'),
			).toBe(false);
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

		it.each([
			'startedAt',
			'endedAt',
			'duration',
		])('leaves %s empty when the row has none', (column) => {
			// without its slot the stub would render the 'plain:' fallback
			showColumns(column);

			const wrapper = mountTable();

			expect(wrapper.find(`.cell-${column}`).text()).toBe('');
		});
	});

	describe('cells with values', () => {
		const STARTED_AT = 1790947707140;
		const ENDED_AT = 1790947772140;

		it('formats the dates and the duration', () => {
			mockStore.dataList = [
				{
					...chat,
					startedAt: STARTED_AT,
					endedAt: ENDED_AT,
					duration: 65,
				},
			];
			showColumns('startedAt', 'endedAt', 'duration');

			const wrapper = mountTable();

			expect(wrapper.find('.cell-startedAt').text()).toBe(
				formatDate(STARTED_AT, FormatDateMode.DATETIME),
			);
			expect(wrapper.find('.cell-endedAt').text()).toBe(
				formatDate(ENDED_AT, FormatDateMode.DATETIME),
			);
			expect(wrapper.find('.cell-duration').text()).toBe('00:01:05');
		});
	});

	describe('opening a chat', () => {
		it("seeds the card with the row's thread, then opens the thread, not the period", () => {
			mockStore.dataList = [
				chat,
			];
			const leftThread = {
				id: 'thread-1',
			};
			mockCreateLeftThread.mockReturnValue(leftThread);
			const wrapper = mountTable();

			wrapper
				.findComponent({
					name: 'WtIconBtn',
				})
				.vm.$emit('click');

			expect(mockCreateLeftThread).toHaveBeenCalledWith(chat.thread, {
				serviceConfig: 'service-config',
			});
			expect(mockSeedClosedChat).toHaveBeenCalledWith(leftThread);
			expect(mockOpenChat).toHaveBeenCalledWith('thread-1');
			expect(order).toEqual([
				'createLeftThread',
				'seedClosedChat',
				'openChat',
			]);
		});
	});

	describe('table events', () => {
		it('makes the columns sortable and passes sorting to the store', () => {
			const wrapper = mountTable();

			tableOf(wrapper).vm.$emit('sort', 'column', 'order');

			expect(tableOf(wrapper).props('sortable')).toBe(true);
			expect(mockStore.updateSort).toHaveBeenCalledWith('column', 'order');
		});

		// the design has no checkboxes on the Closed tab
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
