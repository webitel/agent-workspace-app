import { beforeEach, describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';

const offlineMembers = vi.fn();
const agent = shallowRef<{
	offlineMembers: typeof offlineMembers;
} | null>(null);

vi.mock(
	'../../../../../../../../app/api/socket/composables/useWebSocketClient',
	() => ({
		useWebSocketClient: () => ({
			agent,
		}),
	}),
);

import { getOfflineMembersTotal } from '../getOfflineMembersTotal';

describe('getOfflineMembersTotal', () => {
	beforeEach(() => {
		offlineMembers.mockReset();
		agent.value = {
			offlineMembers,
		};
	});

	it('asks for the total of every member, without a search', async () => {
		offlineMembers.mockResolvedValue({
			items: [],
			next: true,
			total: 0,
		});

		await getOfflineMembersTotal();

		expect(offlineMembers).toHaveBeenCalledWith('', 1, 1, '', [
			'total',
		]);
	});

	it('returns the total the backend counted', async () => {
		offlineMembers.mockResolvedValue({
			items: [],
			next: true,
			total: 42,
		});

		await expect(getOfflineMembersTotal()).resolves.toBe(42);
	});

	it('returns no total when the backend did not count it', async () => {
		offlineMembers.mockResolvedValue({
			items: [],
			next: false,
		});

		await expect(getOfflineMembersTotal()).resolves.toBeUndefined();
	});

	it('returns no total without an agent session', async () => {
		agent.value = null;

		await expect(getOfflineMembersTotal()).resolves.toBeUndefined();
		expect(offlineMembers).not.toHaveBeenCalled();
	});

	it('passes a failed request on to the caller', async () => {
		offlineMembers.mockRejectedValue(new Error('socket closed'));

		await expect(getOfflineMembersTotal()).rejects.toThrow('socket closed');
	});
});
