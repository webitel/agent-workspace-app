import { createTestingPinia } from '@pinia/testing';
import { setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

const { getStatusStatisticsItem } = vi.hoisted(() => ({
	getStatusStatisticsItem: vi.fn(),
}));

vi.mock('@webitel/api-services/api', () => ({
	AgentsAPI: {
		getStatusStatisticsItem,
	},
}));

const agent = ref();

vi.mock(
	'../../../../../../app/api/socket/composables/useWebSocketClient',
	() => ({
		useWebSocketClient: () => ({
			agent,
			getAgentSession: vi.fn(),
			getClient: vi.fn(),
		}),
	}),
);

import { useAgentStatisticsStore } from '../agent-statistics';

const startOfLocalDay = (day: number) =>
	String(new Date(2026, 11, day, 0, 0, 0, 0).getTime());
const endOfLocalDay = (day: number) =>
	String(new Date(2026, 11, day, 23, 59, 59, 999).getTime());

describe('useAgentStatisticsStore', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date(2026, 11, 30, 23, 59, 58));
		getStatusStatisticsItem.mockReset().mockResolvedValue({
			online: '60',
		});
		agent.value = {
			agentId: 42,
		};
		setActivePinia(
			createTestingPinia({
				stubActions: false,
			}),
		);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("asks for the agent's own figures of the current day, and of the new day after midnight", async () => {
		const store = useAgentStatisticsStore();

		await store.loadStatistics();
		expect(getStatusStatisticsItem).toHaveBeenLastCalledWith({
			agentId: 42,
			from: startOfLocalDay(30),
			to: endOfLocalDay(30),
		});

		vi.setSystemTime(new Date(2026, 11, 31, 0, 0, 3));
		await store.loadStatistics();
		expect(getStatusStatisticsItem).toHaveBeenLastCalledWith({
			agentId: 42,
			from: startOfLocalDay(31),
			to: endOfLocalDay(31),
		});
	});

	it('asks for nothing while the user has no agent', async () => {
		agent.value = undefined;
		const store = useAgentStatisticsStore();

		await store.loadStatistics();
		expect(getStatusStatisticsItem).not.toHaveBeenCalled();

		// the same store does ask once there is an agent
		agent.value = {
			agentId: 42,
		};
		await store.loadStatistics();
		expect(getStatusStatisticsItem).toHaveBeenCalledTimes(1);
	});

	it('keeps the last figures when a refresh fails', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const store = useAgentStatisticsStore();
		await store.loadStatistics();

		getStatusStatisticsItem.mockRejectedValueOnce(new Error('500'));
		await store.loadStatistics();

		expect(getStatusStatisticsItem).toHaveBeenCalledTimes(2);
		expect(store.statistics).toEqual({
			online: '60',
		});
		warn.mockRestore();
	});
});
