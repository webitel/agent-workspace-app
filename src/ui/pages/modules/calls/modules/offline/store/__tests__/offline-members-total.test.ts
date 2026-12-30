import { createTestingPinia } from '@pinia/testing';
import { setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/getOfflineMembersTotal', () => ({
	getOfflineMembersTotal: vi.fn(),
}));

import { getOfflineMembersTotal } from '../../api/getOfflineMembersTotal';
import { useOfflineMembersTotalStore } from '../offline-members-total';

const getTotalMock = vi.mocked(getOfflineMembersTotal);

const deferred = <T>() => {
	let resolve: (value: T) => void = () => {};
	const promise = new Promise<T>((resolvePromise) => {
		resolve = resolvePromise;
	});
	return {
		promise,
		resolve,
	};
};

describe('useOfflineMembersTotalStore', () => {
	beforeEach(() => {
		getTotalMock.mockReset();
		setActivePinia(
			createTestingPinia({
				stubActions: false,
			}),
		);
	});

	it('has no total until it is read', () => {
		const store = useOfflineMembersTotalStore();

		expect(store.offlineMembersTotal).toBeUndefined();
	});

	it('keeps the total it read', async () => {
		getTotalMock.mockResolvedValue(7);
		const store = useOfflineMembersTotalStore();

		await store.loadOfflineMembersTotal();

		expect(store.offlineMembersTotal).toBe(7);
	});

	it('clears the total when nothing was counted', async () => {
		getTotalMock.mockResolvedValueOnce(7);
		getTotalMock.mockResolvedValueOnce(undefined);
		const store = useOfflineMembersTotalStore();

		await store.loadOfflineMembersTotal();
		expect(store.offlineMembersTotal).toBe(7);
		await store.loadOfflineMembersTotal();

		expect(store.offlineMembersTotal).toBeUndefined();
	});

	it('keeps the last total when a read fails', async () => {
		const consoleError = vi
			.spyOn(console, 'error')
			.mockImplementation(() => {});
		getTotalMock.mockResolvedValueOnce(7);
		getTotalMock.mockRejectedValueOnce(new Error('socket closed'));
		const store = useOfflineMembersTotalStore();

		await store.loadOfflineMembersTotal();
		expect(store.offlineMembersTotal).toBe(7);
		await store.loadOfflineMembersTotal();

		expect(getTotalMock).toHaveBeenCalledTimes(2);
		expect(consoleError).toHaveBeenCalledOnce();
		expect(store.offlineMembersTotal).toBe(7);
		consoleError.mockRestore();
	});

	it('keeps the latest read when an older one answers last', async () => {
		const olderRead = deferred<number>();
		const newerRead = deferred<number>();
		getTotalMock.mockReturnValueOnce(olderRead.promise);
		getTotalMock.mockReturnValueOnce(newerRead.promise);
		const store = useOfflineMembersTotalStore();

		const olderLoad = store.loadOfflineMembersTotal();
		const newerLoad = store.loadOfflineMembersTotal();
		newerRead.resolve(4);
		await newerLoad;
		olderRead.resolve(5);
		await olderLoad;

		expect(store.offlineMembersTotal).toBe(4);
	});
});
