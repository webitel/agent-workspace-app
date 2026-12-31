import { flushPromises, mount } from '@vue/test-utils';
import { WebitelLicense } from '@webitel/ui-sdk/modules/Userinfo';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

const { getStatusStatisticsItem, hasLicense } = vi.hoisted(() => ({
	getStatusStatisticsItem: vi.fn(),
	hasLicense: vi.fn(),
}));

vi.mock('@webitel/api-services/api', () => ({
	AgentsAPI: {
		getStatusStatisticsItem,
	},
}));

vi.mock('@webitel/ui-sdk/components', () => ({
	WtIndicator: {
		template: '<i />',
	},
	WtLayout: {
		template: '<section><slot /></section>',
	},
}));

vi.mock('@webitel/ui-sdk/modules/Userinfo', () => ({
	WebitelLicense: {
		CallCenter: 'CALL_CENTER',
		CallManager: 'CALL_MANAGER',
	},
}));

vi.mock('../../../../../features/userinfo/stores/userinfoStore', () => ({
	useUserinfoStore: () => ({
		hasLicense,
	}),
}));

vi.mock('../../../../../app/api/socket/composables/useWebSocketClient', () => ({
	useWebSocketClient: () => ({
		agent: ref({
			agentId: 42,
		}),
		getAgentSession: vi.fn(),
		getClient: vi.fn(),
	}),
}));

import TheHomePage from '../the-home-page.vue';

const REFRESH_MS = 5000;

const setLicenses = (...licenses: string[]) =>
	hasLicense.mockImplementation((license: string) =>
		licenses.includes(license),
	);

const setTabHidden = (hidden: boolean) =>
	vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);

describe('the-home-page', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		getStatusStatisticsItem.mockReset().mockResolvedValue({
			online: '60',
		});
		setLicenses(WebitelLicense.CallCenter);
		setActivePinia(createPinia());
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.useRealTimers();
	});

	it('shows the new time of the statuses every 5 seconds', async () => {
		const wrapper = mount(TheHomePage);
		await flushPromises();
		expect(wrapper.text()).toContain('00:01:00');

		getStatusStatisticsItem.mockResolvedValue({
			online: '65',
		});
		await vi.advanceTimersByTimeAsync(REFRESH_MS);
		expect(wrapper.text()).toContain('00:01:05');

		wrapper.unmount();
	});

	it('stops asking for the statistics when the agent leaves the page', async () => {
		const wrapper = mount(TheHomePage);
		await vi.advanceTimersByTimeAsync(REFRESH_MS);
		expect(getStatusStatisticsItem).toHaveBeenCalledTimes(2);

		wrapper.unmount();
		await vi.advanceTimersByTimeAsync(REFRESH_MS * 3);
		expect(getStatusStatisticsItem).toHaveBeenCalledTimes(2);
	});

	it('does not ask for the statistics while the browser tab is hidden', async () => {
		const wrapper = mount(TheHomePage);
		await flushPromises();
		expect(getStatusStatisticsItem).toHaveBeenCalledTimes(1);

		setTabHidden(true);
		await vi.advanceTimersByTimeAsync(REFRESH_MS * 3);
		expect(getStatusStatisticsItem).toHaveBeenCalledTimes(1);

		setTabHidden(false);
		await vi.advanceTimersByTimeAsync(REFRESH_MS);
		expect(getStatusStatisticsItem).toHaveBeenCalledTimes(2);

		wrapper.unmount();
	});

	it('neither shows nor requests the statistics without the call center license', async () => {
		setLicenses(WebitelLicense.CallManager);
		const wrapper = mount(TheHomePage);
		await vi.advanceTimersByTimeAsync(REFRESH_MS);

		expect(hasLicense).toHaveBeenCalledWith(WebitelLicense.CallCenter);
		expect(wrapper.text()).toBe('');
		expect(getStatusStatisticsItem).not.toHaveBeenCalled();

		wrapper.unmount();
	});
});
