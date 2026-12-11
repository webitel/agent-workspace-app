import { WebitelImApiGatewayV1CrmContactSource as CrmContactSource } from '@webitel/api-services/gen-wire/models';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { listCandidates, setCrmContact, notify } = vi.hoisted(() => ({
	listCandidates: vi.fn(),
	setCrmContact: vi.fn(),
	notify: vi.fn((err: unknown) => err),
}));

vi.mock('@webitel/api-services/gen-wire', () => ({
	getWebitelImApiGatewayV1Threadmanagement: () => ({
		threadManagementListContactCandidates: listCandidates,
		threadManagementSetCrmContact: setCrmContact,
	}),
}));

vi.mock('@webitel/api-services/api/defaults', () => ({
	getDefaultInstance: () => ({}),
}));

vi.mock('@webitel/api-services/api/transformers', () => ({
	applyTransform: (value: unknown, transforms: ((v: unknown) => unknown)[]) =>
		transforms.reduce((result, transform) => transform(result), value),
	notify,
}));

const { loadThreadContactCandidates, setThreadCrmContact } = await import(
	'../threadCrmContact'
);

describe('threadCrmContact', () => {
	afterEach(() => {
		vi.clearAllMocks();
	});

	it("gives the candidates' contact ids in the backend's order and the bound contact", async () => {
		listCandidates.mockResolvedValue({
			data: {
				candidates: [
					{
						crm_contact_id: '9',
					},
					{},
					{
						crm_contact_id: '3',
					},
				],
				crm_contact_id: '9',
			},
		});

		await expect(loadThreadContactCandidates('thread-1')).resolves.toEqual({
			candidateIds: [
				'9',
				'3',
			],
			crmContactId: '9',
		});
		expect(listCandidates).toHaveBeenCalledWith('thread-1');
	});

	it('has no bound contact when the backend sends an empty id', async () => {
		listCandidates.mockResolvedValue({
			data: {
				crm_contact_id: '',
			},
		});

		await expect(loadThreadContactCandidates('thread-1')).resolves.toEqual({
			candidateIds: [],
			crmContactId: undefined,
		});
	});

	it('notifies the agent and throws when the candidates fail to load', async () => {
		const error = new Error('network');
		listCandidates.mockRejectedValue(error);

		await expect(loadThreadContactCandidates('thread-1')).rejects.toBe(error);
		expect(notify).toHaveBeenCalledWith(error);
	});

	it('binds the contact with how the agent chose it', async () => {
		setCrmContact.mockResolvedValue({
			data: {},
		});

		await setThreadCrmContact(
			'thread-1',
			'42',
			CrmContactSource.CrmContactSourceCreated,
		);

		expect(setCrmContact).toHaveBeenCalledWith('thread-1', {
			crm_contact_id: '42',
			source: CrmContactSource.CrmContactSourceCreated,
		});
	});

	it('notifies the agent and throws when binding fails', async () => {
		const error = new Error('forbidden');
		setCrmContact.mockRejectedValue(error);

		await expect(
			setThreadCrmContact(
				'thread-1',
				'42',
				CrmContactSource.CrmContactSourceSelected,
			),
		).rejects.toBe(error);
		expect(notify).toHaveBeenCalledWith(error);
	});
});
