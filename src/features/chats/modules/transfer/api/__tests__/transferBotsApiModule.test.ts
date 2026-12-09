import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchContactsMock = vi.fn();
const notifyMock = vi.fn();

vi.mock('../../../../api/chatSdk', () => ({
	contactsService: {
		fetchContacts: (...args: unknown[]) => fetchContactsMock(...args),
	},
}));

vi.mock('@webitel/api-services/api/transformers', () => ({
	applyTransform: (
		value: unknown,
		transformers: ((value: unknown) => unknown)[],
	) => transformers.reduce((result, transform) => transform(result), value),
	notify: (value: unknown) => {
		notifyMock(value);
		return value;
	},
}));

import { transferBotsApiModule } from '../transferBotsApiModule';

describe('transferBotsApiModule', () => {
	beforeEach(() => {
		fetchContactsMock.mockReset();
		notifyMock.mockReset();
		fetchContactsMock.mockResolvedValue({
			items: [],
			next: false,
		});
	});

	it('asks for bots only, searching by the table search', async () => {
		await transferBotsApiModule.getList({
			page: 2,
			size: 10,
			search: 'support',
		});

		expect(fetchContactsMock).toHaveBeenCalledWith({
			page: 2,
			size: 10,
			q: 'support',
			onlyBots: true,
		});
	});

	it('sends no search for an empty one', async () => {
		await transferBotsApiModule.getList({
			search: '',
		});

		expect(fetchContactsMock.mock.calls[0][0].q).toBeUndefined();
	});

	it('returns bot rows and whether there is a next page', async () => {
		fetchContactsMock.mockResolvedValue({
			items: [
				{
					id: 'c-1',
					name: 'Support bot',
					iss: 'bot-issuer',
					sub: 'bot-1',
				},
			],
			next: true,
		});

		await expect(transferBotsApiModule.getList()).resolves.toEqual({
			items: [
				{
					id: 'c-1',
					name: 'Support bot',
					description: '',
					iss: 'bot-issuer',
					sub: 'bot-1',
				},
			],
			next: true,
		});
	});

	it('notifies a failed load and passes the error on', async () => {
		const error = new Error('forbidden');
		fetchContactsMock.mockRejectedValue(error);

		await expect(transferBotsApiModule.getList()).rejects.toBe(error);
		expect(notifyMock).toHaveBeenCalledWith(error);
	});
});
