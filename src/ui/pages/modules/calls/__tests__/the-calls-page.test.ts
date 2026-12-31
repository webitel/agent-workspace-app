import { createTestingPinia } from '@pinia/testing';
import { flushPromises, mount } from '@vue/test-utils';
import { WtLayout, WtTabs } from '@webitel/ui-sdk/components';
import { setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive, shallowRef } from 'vue';

import { CallsPageTab } from '../enums/CallsPageTab.enum';

const route = reactive<{
	name: CallsPageTab;
}>({
	name: CallsPageTab.Missed,
});

vi.mock('vue-router', () => ({
	useRoute: () => route,
	useRouter: () => ({
		push: vi.fn(),
	}),
}));

/**
 * @author Oleksandr Palonnyi
 * Shaped like the SDK's Agent: the count is a class getter over a private
 * field that a socket handler rewrites through a method, which is the path the
 * page relies on to stay current, not a plain property
 * [WS-127](https://webitel.atlassian.net/browse/WS-127) [NWS][FE] US_12.06. Дзвінки. Індикатори у вкладках
 */
class AgentDouble {
	private waitingCallsAll = 0;

	constructor(
		public agentId: number,
		waitingCallsAll = 0,
	) {
		this.waitingCallsAll = waitingCallsAll;
	}

	get waitingCallsAllCount(): number {
		return this.waitingCallsAll;
	}

	setWaitingList(waitingCallsAll: number): void {
		this.waitingCallsAll = waitingCallsAll;
	}
}

/**
 * @author Oleksandr Palonnyi
 * Only what the page reads: `reactive()`'s type drops a class's private
 * fields, so a reactive AgentDouble would not fit the class type itself
 * [WS-127](https://webitel.atlassian.net/browse/WS-127) [NWS][FE] US_12.06. Дзвінки. Індикатори у вкладках
 */
interface PageAgent {
	agentId: number;
	readonly waitingCallsAllCount: number;
}

const agent = shallowRef<PageAgent | null>(null);

vi.mock('../../../../../app/api/socket/composables/useWebSocketClient', () => ({
	useWebSocketClient: () => ({
		agent,
	}),
}));

vi.mock('../modules/missed/store/missed-calls', () => ({
	useMissedCallsDataListStore: () => ({}),
}));
vi.mock('../modules/offline/store/offline-calls', () => ({
	useOfflineCallsDataListStore: () => ({}),
}));
vi.mock('../modules/self-assigned/store/self-assigned-calls', () => ({
	useSelfAssignedCallsDataListStore: () => ({}),
}));

/**
 * @author Oleksandr Palonnyi
 * vi.mock factories are hoisted above the file's own declarations
 * [WS-127](https://webitel.atlassian.net/browse/WS-127) [NWS][FE] US_12.06. Дзвінки. Індикатори у вкладках
 */
const { stubComponent } = vi.hoisted(() => ({
	stubComponent: (name: string) => ({
		default: {
			name,
			template: '<div />',
		},
	}),
}));

vi.mock('../calls-page-action-panel.vue', () =>
	stubComponent('CallsPageActionPanel'),
);
vi.mock('../modules/missed/missed-calls-table.vue', () =>
	stubComponent('MissedCallsTable'),
);
vi.mock('../modules/offline/offline-calls-table.vue', () =>
	stubComponent('OfflineCallsTable'),
);
vi.mock('../modules/self-assigned/self-assigned-calls-table.vue', () =>
	stubComponent('SelfAssignedCallsTable'),
);

import { useOfflineMembersTotalStore } from '../modules/offline/store/offline-members-total';
import TheCallsPage from '../the-calls-page.vue';

let offlineMembersTotalStore: ReturnType<typeof useOfflineMembersTotalStore>;

/**
 * @author Oleksandr Palonnyi
 * WtTabs is an async component, its import resolving a moment after mounting.
 * WtLayout and WtTabs are registered app-wide by the ui-sdk plugin in main.ts.
 * [WS-127](https://webitel.atlassian.net/browse/WS-127) [NWS][FE] US_12.06. Дзвінки. Індикатори у вкладках
 */
const mountPage = async () => {
	const wrapper = mount(TheCallsPage, {
		global: {
			components: {
				WtLayout,
				WtTabs,
			},
		},
	});
	await vi.waitFor(() => expect(wrapper.find('.wt-tab').exists()).toBe(true));
	return wrapper;
};

const tabButton = (
	wrapper: Awaited<ReturnType<typeof mountPage>>,
	label: string,
) => wrapper.findAll('.wt-tab').find((tab) => tab.text().includes(label));

const badgeOf = (
	wrapper: Awaited<ReturnType<typeof mountPage>>,
	label: string,
) => tabButton(wrapper, label)?.find('.wt-badge');

describe('the-calls-page', () => {
	beforeEach(() => {
		route.name = CallsPageTab.Missed;
		agent.value = new AgentDouble(1);
		setActivePinia(
			createTestingPinia({
				createSpy: vi.fn,
			}),
		);
		offlineMembersTotalStore = useOfflineMembersTotalStore();
	});

	describe('tab indicators', () => {
		it('shows no indicator on Missed', async () => {
			const wrapper = await mountPage();

			expect(badgeOf(wrapper, 'ui.pages.calls.pageTabs.missed')?.exists()).toBe(
				false,
			);
		});

		it('shows a grey count of every self-assigned call', async () => {
			agent.value = new AgentDouble(1, 12);

			const wrapper = await mountPage();

			const badge = badgeOf(wrapper, 'ui.pages.calls.pageTabs.selfAssigned');
			expect(badge?.text()).toBe('12');
			expect(badge?.classes()).toContain('wt-badge--color-secondary');
		});

		it('follows the self-assigned count as the socket changes it', async () => {
			const liveAgent = reactive(new AgentDouble(1));
			agent.value = liveAgent;
			const wrapper = await mountPage();

			liveAgent.setWaitingList(3);
			await flushPromises();

			expect(
				badgeOf(wrapper, 'ui.pages.calls.pageTabs.selfAssigned')?.text(),
			).toBe('3');
		});

		it('shows a grey count of every offline member', async () => {
			offlineMembersTotalStore.offlineMembersTotal = 5;

			const wrapper = await mountPage();

			const badge = badgeOf(wrapper, 'ui.pages.calls.pageTabs.offline');
			expect(badge?.text()).toBe('5');
			expect(badge?.classes()).toContain('wt-badge--color-secondary');
		});

		it('shows a zero count rather than none', async () => {
			offlineMembersTotalStore.offlineMembersTotal = 0;

			const wrapper = await mountPage();

			expect(
				badgeOf(wrapper, 'ui.pages.calls.pageTabs.selfAssigned')?.text(),
			).toBe('0');
			expect(badgeOf(wrapper, 'ui.pages.calls.pageTabs.offline')?.text()).toBe(
				'0',
			);
		});

		it('shows no count before one is known', async () => {
			agent.value = null;

			const wrapper = await mountPage();

			expect(
				badgeOf(wrapper, 'ui.pages.calls.pageTabs.selfAssigned')?.exists(),
			).toBe(false);
			expect(
				badgeOf(wrapper, 'ui.pages.calls.pageTabs.offline')?.exists(),
			).toBe(false);
		});
	});

	describe('reading the offline members count', () => {
		it('reads it when the page opens', async () => {
			await mountPage();

			expect(
				offlineMembersTotalStore.loadOfflineMembersTotal,
			).toHaveBeenCalledTimes(1);
		});

		it('reads it again once the agent session appears', async () => {
			agent.value = null;
			await mountPage();

			agent.value = new AgentDouble(1);
			await flushPromises();

			expect(
				offlineMembersTotalStore.loadOfflineMembersTotal,
			).toHaveBeenCalledTimes(2);
		});

		it('does not read it again when the same agent is set again', async () => {
			await mountPage();

			agent.value = reactive(new AgentDouble(1));
			await flushPromises();

			expect(
				offlineMembersTotalStore.loadOfflineMembersTotal,
			).toHaveBeenCalledTimes(1);
		});

		it('reads it again for another agent', async () => {
			await mountPage();

			agent.value = new AgentDouble(2);
			await flushPromises();

			expect(
				offlineMembersTotalStore.loadOfflineMembersTotal,
			).toHaveBeenCalledTimes(2);
		});

		it('reads it again when the agent opens the Offline tab', async () => {
			await mountPage();

			route.name = CallsPageTab.Offline;
			await flushPromises();

			expect(
				offlineMembersTotalStore.loadOfflineMembersTotal,
			).toHaveBeenCalledTimes(2);
		});

		it('does not read it when the agent leaves the Offline tab', async () => {
			route.name = CallsPageTab.Offline;
			await mountPage();

			route.name = CallsPageTab.SelfAssigned;
			await flushPromises();

			expect(
				offlineMembersTotalStore.loadOfflineMembersTotal,
			).toHaveBeenCalledTimes(1);
		});

		it('reads it again each time the agent comes back to the Offline tab', async () => {
			route.name = CallsPageTab.Offline;
			await mountPage();

			route.name = CallsPageTab.Missed;
			await flushPromises();
			route.name = CallsPageTab.Offline;
			await flushPromises();

			expect(
				offlineMembersTotalStore.loadOfflineMembersTotal,
			).toHaveBeenCalledTimes(2);
		});

		it('reads it once on a page opened on the Offline tab', async () => {
			route.name = CallsPageTab.Offline;

			await mountPage();

			expect(
				offlineMembersTotalStore.loadOfflineMembersTotal,
			).toHaveBeenCalledTimes(1);
		});
	});
});
