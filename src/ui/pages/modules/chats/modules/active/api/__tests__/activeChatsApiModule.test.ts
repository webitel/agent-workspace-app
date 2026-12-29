import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockThreadManagementSearch = vi.fn();

vi.mock('@webitel/api-services/gen-wire', () => ({
	getWebitelImApiGatewayV1Threadmanagement: () => ({
		threadManagementSearch: mockThreadManagementSearch,
	}),
}));

const mockContactsGetList = vi.fn();

vi.mock('@webitel/api-services/api', () => ({
	ContactsAPI: {
		getList: (...args: unknown[]) => mockContactsGetList(...args),
	},
}));

import { ChatChannelType } from '../../../../../../../../features/chats/enums/ChatChannelType.enum';
import { activeChatsApiModule } from '../activeChatsApiModule';

const NOW = 1790947800000;
const JOINED_AT = NOW - 90_000;

const member = (contact: Record<string, unknown>) => ({
	contact,
});

const client = member({
	sub: 'client',
	iss: 'telegram',
	name: 'John Doe',
	username: 'john',
});

// the API responds in snake_case, the module converts it with snakeToCamel
const thread = (overrides: Record<string, unknown> = {}) => ({
	id: 'thread-1',
	joined_at: String(JOINED_AT),
	members: [
		member({
			sub: 'bot',
			iss: 'bot',
			name: 'Bot',
			is_bot: true,
		}),
		member({
			sub: 'agent',
			iss: 'webitel',
			name: 'Agent',
		}),
		client,
	],
	last_content_msg: {
		body: 'Hello',
	},
	channel: {
		id: 'gate-1',
		name: 'Support bot',
		type: 'THREAD_CHANNEL_TYPE_WHATSAPP',
	},
	queue: {
		id: '472',
		name: 'Support',
	},
	...overrides,
});

// the CRM contacts the agent may see, as ContactsAPI returns them (camelCase)
const respondContacts = (items: Record<string, unknown>[]) =>
	mockContactsGetList.mockResolvedValue({
		items,
		next: false,
	});

const respond = (data: Record<string, unknown>) =>
	mockThreadManagementSearch.mockResolvedValue({
		data,
	});

const getList = (params: Record<string, unknown> = {}) =>
	activeChatsApiModule.getList(params);

const requestParams = () => mockThreadManagementSearch.mock.calls[0][0];

describe('activeChatsApiModule.getList', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(NOW);
		mockThreadManagementSearch.mockReset();
		mockContactsGetList.mockReset();
		respond({
			items: [],
		});
		respondContacts([]);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	describe('request', () => {
		it('passes paging and the full set of fields', async () => {
			await getList({
				page: 2,
				size: 20,
			});

			expect(requestParams()).toEqual({
				page: 2,
				size: 20,
				q: undefined,
				q_scope: 'THREAD_SEARCH_QUERY_SCOPE_COUNTERPARTS',
				sort: '+joined_at',
				fields: [
					'id',
					'joined_at',
					'members',
					'last_content_msg',
					'channel',
					'queue',
					'crm_contact_id',
				],
			});
		});

		it('passes the search text', async () => {
			await getList({
				search: 'john',
			});

			expect(requestParams().q).toBe('john');
		});

		// by Name only: not the subject, the variables or the agent's own name
		it('searches among the counterparts only', async () => {
			await getList({
				search: 'john',
			});

			expect(requestParams().q_scope).toBe(
				'THREAD_SEARCH_QUERY_SCOPE_COUNTERPARTS',
			);
		});

		it('does not send an empty search', async () => {
			await getList({
				search: '',
			});

			expect(requestParams().q).toBeUndefined();
		});

		it.each([
			[
				undefined,
				'+joined_at',
			],
			[
				'+duration',
				'-joined_at',
			],
			[
				'-duration',
				'+joined_at',
			],
			[
				'-joined_at',
				'-joined_at',
			],
			[
				'+channel_name',
				'+channel_name',
			],
			[
				'-queue_name',
				'-queue_name',
			],
			[
				'-name',
				'-name',
			],
		])('maps sort %s to %s', async (sort, apiSort) => {
			await getList({
				sort,
			});

			expect(requestParams().sort).toBe(apiSort);
		});
	});

	describe('response', () => {
		it('maps a thread to a table row', async () => {
			respond({
				items: [
					thread(),
				],
				next: true,
			});

			expect(await getList()).toEqual({
				items: [
					{
						id: 'thread-1',
						name: 'John Doe',
						username: 'john',
						source: 'Support bot',
						sourceType: ChatChannelType.ThreadChannelTypeWhatsapp,
						queue: 'Support',
						message: 'Hello',
						startedAt: JOINED_AT,
						duration: 90,
						crmContactId: undefined,
					},
				],
				next: true,
			});
		});

		it('falls back to the username when the client has no name', async () => {
			respond({
				items: [
					thread({
						members: [
							member({
								sub: 'client',
								username: 'john',
							}),
						],
					}),
				],
			});

			const { items } = await getList();

			expect(items[0].name).toBe('john');
		});

		it('falls back to the phone when the client has neither a name nor a username', async () => {
			respond({
				items: [
					thread({
						members: [
							member({
								sub: 'client',
								phone: '+12023417842',
							}),
						],
					}),
				],
			});

			const { items } = await getList();

			expect(items[0].name).toBe('+12023417842');
		});

		// a WhatsApp username is the number without its plus
		it('skips a username a person cannot read for the phone', async () => {
			respond({
				items: [
					thread({
						members: [
							member({
								sub: 'client',
								iss: 'whatsapp',
								type: 'whatsapp',
								username: '12023417842',
								phone: '+12023417842',
							}),
						],
					}),
				],
			});

			const { items } = await getList();

			expect(items[0]).toMatchObject({
				name: '+12023417842',
				username: '12023417842',
			});
		});

		it('leaves the queue empty when the thread has none', async () => {
			respond({
				items: [
					thread({
						queue: undefined,
					}),
				],
			});

			const { items } = await getList();

			expect(items[0].queue).toBe('');
		});

		describe('the CRM contact picked for the thread', () => {
			it('loads the names of the page’s CRM contacts in one request', async () => {
				respond({
					items: [
						thread({
							id: 'thread-1',
							crm_contact_id: 'contact-7',
						}),
						thread({
							id: 'thread-2',
							crm_contact_id: 'contact-8',
						}),
						thread({
							id: 'thread-3',
							crm_contact_id: 'contact-7',
						}),
					],
				});

				await getList();

				expect(mockContactsGetList).toHaveBeenCalledExactlyOnceWith({
					id: [
						'contact-7',
						'contact-8',
					],
					size: 2,
					fields: [
						'id',
						'name',
					],
				});
			});

			it('does not load contacts when no thread on the page has one', async () => {
				respond({
					items: [
						thread(),
					],
				});

				const { items } = await getList();

				expect(items).toHaveLength(1);
				expect(mockContactsGetList).not.toHaveBeenCalled();
			});

			it("names the row after the CRM contact and keeps the contact's id", async () => {
				respond({
					items: [
						thread({
							crm_contact_id: 'contact-7',
						}),
					],
				});
				respondContacts([
					{
						id: 'contact-7',
						name: {
							commonName: 'John Smith',
						},
					},
				]);

				const { items } = await getList();

				expect(items[0]).toMatchObject({
					name: 'John Smith',
					crmContactId: 'contact-7',
				});
			});

			it("falls back to the client's messenger name when the contact has none", async () => {
				respond({
					items: [
						thread({
							crm_contact_id: 'contact-7',
						}),
					],
				});
				respondContacts([
					{
						id: 'contact-7',
					},
				]);

				const { items } = await getList();

				expect(items[0]).toMatchObject({
					name: 'John Doe',
					crmContactId: 'contact-7',
				});
			});

			// the contacts request leaves out a contact the agent may not see
			it('counts a contact that did not come back as none', async () => {
				respond({
					items: [
						thread({
							crm_contact_id: 'contact-7',
						}),
					],
				});

				const { items } = await getList();

				expect(items[0]).toMatchObject({
					name: 'John Doe',
					crmContactId: undefined,
				});
			});

			// api-services notifies the failure itself
			it('keeps the rows on their messenger names when the contacts request fails', async () => {
				respond({
					items: [
						thread({
							crm_contact_id: 'contact-7',
						}),
					],
				});
				mockContactsGetList.mockRejectedValue(new Error('Network Error'));

				const { items } = await getList();

				expect(items[0]).toMatchObject({
					name: 'John Doe',
					crmContactId: undefined,
				});
			});
		});

		it('leaves client fields empty when there is no client', async () => {
			respond({
				items: [
					thread({
						members: [
							member({
								sub: 'agent',
								iss: 'webitel',
								name: 'Agent',
							}),
						],
					}),
				],
			});

			const { items } = await getList();

			expect(items[0]).toMatchObject({
				name: '',
				username: '',
			});
		});

		it('has no start and no duration for a thread the agent is not a member of', async () => {
			respond({
				items: [
					thread({
						joined_at: undefined,
					}),
				],
			});

			const { items } = await getList();

			expect(items[0].startedAt).toBeUndefined();
			expect(items[0].duration).toBeUndefined();
		});

		it('shows the last message of the conversation when a system one came after it', async () => {
			respond({
				items: [
					thread({
						last_msg: {
							body: 'Member added',
						},
					}),
				],
			});

			const { items } = await getList();

			expect(items[0].message).toBe('Hello');
		});

		it('leaves the message empty when the thread has only system messages', async () => {
			respond({
				items: [
					thread({
						last_msg: {
							body: 'Member added',
						},
						last_content_msg: undefined,
					}),
				],
			});

			const { items } = await getList();

			expect(items[0].message).toBe('');
		});

		// an internal thread has no channel to come in through
		it('leaves the source empty when the thread has no channel', async () => {
			respond({
				items: [
					thread({
						channel: undefined,
					}),
				],
			});

			const { items } = await getList();

			expect(items[0].source).toBe('');
			expect(items[0].sourceType).toBeUndefined();
		});

		it('returns an empty list when the response has no items', async () => {
			respond({});

			expect(await getList()).toEqual({
				items: [],
				next: false,
			});
		});
	});

	it('rethrows a request error', async () => {
		const error = new Error('Network Error');
		mockThreadManagementSearch.mockRejectedValue(error);

		await expect(getList()).rejects.toBe(error);
	});
});
