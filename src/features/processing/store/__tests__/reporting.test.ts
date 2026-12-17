import { createTestingPinia } from '@pinia/testing';
import { setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import type { Task } from 'webitel-sdk';

import { mockEmit as emitMock } from '../../../../../test/setup';
import {
	disposeReporting,
	NEXT_DISTRIBUTION_DEFAULT_DELAY_MS,
	useReportingStore,
} from '../reporting';

let nextId = 1;

function makeTask(overrides = {}) {
	const task = reactive({
		id: nextId++,
		isMember: true,
		reportedAt: 0,
		reporting: vi.fn(() => {
			task.reportedAt = Date.now();
			return Promise.resolve({});
		}),
		...overrides,
	});
	return task;
}

const store = (task: ReturnType<typeof makeTask>) =>
	useReportingStore(task as unknown as Task);

describe('reporting store', () => {
	beforeEach(() => {
		setActivePinia(
			createTestingPinia({
				stubActions: false,
			}),
		);
		emitMock.mockClear();
	});

	it('starts as a success, with the next distribution scheduled an hour from now', () => {
		vi.useFakeTimers();
		vi.setSystemTime(Date.UTC(2026, 11, 10, 12));

		const reporting = store(makeTask());

		expect(reporting.isSuccessful).toBe(true);
		expect(reporting.description).toBe('');
		expect(reporting.isNextDistributionScheduled).toBe(true);
		expect(reporting.nextDistributeAt).toBe(
			Date.UTC(2026, 11, 10, 12) + NEXT_DISTRIBUTION_DEFAULT_DELAY_MS,
		);
		vi.useRealTimers();
	});

	it('lets a member call schedule the next one, and a non-member call not', () => {
		expect(store(makeTask()).canScheduleNextDistribution).toBe(true);
		expect(
			store(
				makeTask({
					isMember: false,
				}),
			).canScheduleNextDistribution,
		).toBe(false);
	});

	it('sends what the agent filled in, and is sent afterwards', async () => {
		const task = makeTask();
		const reporting = store(task);
		reporting.description = 'all good';

		await reporting.send();

		expect(task.reporting).toHaveBeenCalledWith({
			success: true,
			description: 'all good',
		});
		expect(reporting.isSent).toBe(true);
		expect(reporting.isSending).toBe(false);
	});

	it('is already sent for a task reported before the store was made', () => {
		expect(
			store(
				makeTask({
					reportedAt: 1,
				}),
			).isSent,
		).toBe(true);
	});

	it('sends once while a request is in flight', async () => {
		const task = makeTask();
		const reporting = store(task);

		const first = reporting.send();
		const second = reporting.send();
		await Promise.all([
			first,
			second,
		]);

		expect(task.reporting).toHaveBeenCalledTimes(1);
	});

	it('reports a failed send and stays unsent', async () => {
		const task = makeTask({
			reporting: vi.fn(() => Promise.reject(new Error('denied'))),
		});
		const reporting = store(task);

		await reporting.send();

		expect(reporting.isSent).toBe(false);
		expect(reporting.isSending).toBe(false);
		expect(emitMock).toHaveBeenCalledWith('notification', {
			type: 'error',
			text: 'denied',
		});
	});

	it('keeps one store per attempt until it is disposed', () => {
		const task = makeTask();
		store(task).description = 'kept';

		expect(store(task).description).toBe('kept');

		disposeReporting(task.id);
		expect(store(task).description).toBe('');
	});
});
