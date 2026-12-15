import { flushPromises } from '@vue/test-utils';
import { ContactsAPI, ContactsSearchMode } from '@webitel/api-services/api';
import {
	EngineSystemSettingName,
	type WebitelContactsContact,
} from '@webitel/api-services/gen/models';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	type EffectScope,
	effectScope,
	nextTick,
	type Ref,
	reactive,
	shallowRef,
} from 'vue';
import { type Call, CallDirection } from 'webitel-sdk';

import { CONTACT_FIELDS } from '../../../../../../ui/sidebar/components/contact/constants/contactFields';
import { useCallContact } from '../useCallContact';

vi.mock('@webitel/api-services/api', async (importOriginal) => ({
	...(await importOriginal<typeof import('@webitel/api-services/api')>()),
	ContactsAPI: {
		getList: vi.fn(),
		get: vi.fn(),
	},
}));

const callsById = reactive<Record<string, Call>>({});
const settings = reactive<Record<string, unknown>>({});

// the real stores pull the socket client in; only these slices are read
vi.mock('../../../../store/calls', () => ({
	useCallsStore: () => ({
		getCallById: (id: string) => callsById[id],
	}),
}));

vi.mock('../../../../../system-settings/store/systemSettings', () => ({
	useSystemSettingsStore: () => ({
		settings,
	}),
}));

const getList = vi.mocked(ContactsAPI.getList);
const get = vi.mocked(ContactsAPI.get);

type ContactsResponse = {
	items: WebitelContactsContact[];
	next: boolean;
};

const createDeferred = <T>() => {
	let resolve!: (value: T) => void;
	let reject!: (reason?: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return {
		promise,
		resolve,
		reject,
	};
};

const buildContact = (id: string): WebitelContactsContact => ({
	id,
	name: {
		commonName: `Contact ${id}`,
	},
});

const found = (...contactIds: string[]): ContactsResponse => ({
	items: contactIds.map(buildContact),
	next: false,
});

const ids = (contacts: Ref<WebitelContactsContact[]>) =>
	contacts.value.map(({ id }) => id);

const buildCall = (overrides: Partial<Call> = {}): Call =>
	reactive({
		id: 'call-1',
		direction: CallDirection.Inbound,
		displayNumber: '+12023417842',
		hideNumber: false,
		hideContact: false,
		bridgedId: '',
		contact: null,
		setContact: vi.fn().mockResolvedValue({}),
		...overrides,
	}) as unknown as Call;

let scope: EffectScope | undefined;

function setup(call: Call) {
	const callRef = shallowRef(call);
	scope = effectScope();
	const result = scope.run(() => useCallContact(callRef));
	if (!result) throw new Error('useCallContact scope did not run');
	return {
		...result,
		callRef,
	};
}

afterEach(() => {
	scope?.stop();
	scope = undefined;
	vi.clearAllMocks();
	for (const id of Object.keys(callsById)) delete callsById[id];
	for (const name of Object.keys(settings)) delete settings[name];
});

describe('useCallContact', () => {
	it('loads the linked contact by its id, with a loader and without searching', async () => {
		const response = createDeferred<WebitelContactsContact>();
		get.mockReturnValue(response.promise);

		const { contacts, isLoading } = setup(
			buildCall({
				contact: {
					id: 42,
					hide: false,
				},
			}),
		);
		expect(isLoading.value).toBe(true);

		response.resolve(buildContact('42'));
		await flushPromises();

		expect(get).toHaveBeenCalledWith({
			itemId: '42',
		});
		expect(ids(contacts)).toEqual([
			'42',
		]);
		expect(isLoading.value).toBe(false);
		expect(getList).not.toHaveBeenCalled();
	});

	it('reports a linked contact that fails to load as unavailable, not as no contact', async () => {
		get.mockRejectedValue(new Error('forbidden'));

		const { contacts, isLoading, isLinkedContactUnavailable } = setup(
			buildCall({
				contact: {
					id: 42,
					hide: false,
				},
			}),
		);
		await flushPromises();

		expect(isLinkedContactUnavailable.value).toBe(true);
		expect(contacts.value).toEqual([]);
		expect(isLoading.value).toBe(false);
	});

	it('shows the agent search over an unavailable linked contact, and gives it back once the query is cleared', async () => {
		get.mockRejectedValue(new Error('forbidden'));
		const { contacts, isLinkedContactUnavailable, search } = setup(
			buildCall({
				contact: {
					id: 42,
					hide: false,
				},
			}),
		);
		await flushPromises();

		getList.mockResolvedValueOnce(found('31'));
		await search({
			query: 'sarah',
			searchMode: ContactsSearchMode.NAME,
		});

		expect(isLinkedContactUnavailable.value).toBe(false);
		expect(ids(contacts)).toEqual([
			'31',
		]);

		await search({
			query: '',
			searchMode: ContactsSearchMode.NAME,
		});

		expect(isLinkedContactUnavailable.value).toBe(true);
	});

	it('does not report a failed number search as an unavailable linked contact', async () => {
		getList.mockRejectedValue(new Error('network error'));

		const { isLinkedContactUnavailable } = setup(buildCall());
		await flushPromises();

		expect(isLinkedContactUnavailable.value).toBe(false);
	});

	it('forgets an unavailable linked contact once another call is opened', async () => {
		get.mockRejectedValue(new Error('forbidden'));
		const { isLinkedContactUnavailable, callRef } = setup(
			buildCall({
				contact: {
					id: 42,
					hide: false,
				},
			}),
		);
		await flushPromises();

		getList.mockResolvedValueOnce(found());
		callRef.value = buildCall({
			id: 'call-2',
		});
		await flushPromises();

		expect(isLinkedContactUnavailable.value).toBe(false);
	});

	it('loads nothing when the only found contact it linked comes back from the socket', async () => {
		getList.mockResolvedValue(found('15'));
		const call = buildCall();

		const { contacts, isLoading } = setup(call);
		await flushPromises();
		// what the socket `set_contact` event does through the SDK's setContactId
		call.contact = {
			id: 15,
			hide: false,
		};
		await nextTick();

		expect(get).not.toHaveBeenCalled();
		expect(isLoading.value).toBe(false);
		expect(ids(contacts)).toEqual([
			'15',
		]);
	});

	it('loads nothing when the link of the only found contact comes from the socket before setContact resolves', async () => {
		getList.mockResolvedValue(found('15'));
		const linking = createDeferred<object>();
		const call = buildCall({
			setContact: vi.fn().mockReturnValue(linking.promise),
		});

		const { contacts, isLoading } = setup(call);
		await flushPromises();
		// the SDK does not order the `set_contact` event and the request's reply
		call.contact = {
			id: 15,
			hide: false,
		};
		await flushPromises();

		expect(get).not.toHaveBeenCalled();
		expect(isLoading.value).toBe(false);
		expect(ids(contacts)).toEqual([
			'15',
		]);

		linking.resolve({});
		await flushPromises();

		expect(ids(contacts)).toEqual([
			'15',
		]);
	});

	it('shows at once, without loading it, a found contact someone else links', async () => {
		getList.mockResolvedValue(found('15', '16'));
		const call = buildCall();

		const { contacts, isLoading } = setup(call);
		await flushPromises();
		call.contact = {
			id: 16,
			hide: false,
		};
		await nextTick();

		expect(get).not.toHaveBeenCalled();
		expect(isLoading.value).toBe(false);
		expect(contacts.value).toEqual([
			buildContact('16'),
		]);
	});

	it('searches the number with every field the contact card shows', async () => {
		getList.mockResolvedValue(found());

		setup(buildCall());
		await flushPromises();

		expect(getList).toHaveBeenCalledWith(
			expect.objectContaining({
				fields: CONTACT_FIELDS,
			}),
		);
	});

	it('shows the loader while searching, then the found contacts', async () => {
		const response = createDeferred<ContactsResponse>();
		getList.mockReturnValue(response.promise);

		const { contacts, isLoading } = setup(buildCall());
		expect(isLoading.value).toBe(true);
		expect(ids(contacts)).toEqual([]);

		response.resolve(found('15', '16'));
		await flushPromises();

		expect(isLoading.value).toBe(false);
		expect(ids(contacts)).toEqual([
			'15',
			'16',
		]);
	});

	it('searches again when the call changes', async () => {
		getList.mockResolvedValueOnce(found('15', '16'));
		const { contacts, callRef } = setup(buildCall());
		await flushPromises();

		getList.mockResolvedValueOnce(found());
		callRef.value = buildCall({
			id: 'call-2',
			displayNumber: '+12023417843',
		});
		await flushPromises();

		expect(getList).toHaveBeenCalledTimes(2);
		expect(ids(contacts)).toEqual([]);
	});

	it('does not let a late result of the previous call overwrite the current one', async () => {
		const first = createDeferred<ContactsResponse>();
		const second = createDeferred<ContactsResponse>();
		getList.mockReturnValueOnce(first.promise);
		getList.mockReturnValueOnce(second.promise);

		const { contacts, isLoading, callRef } = setup(buildCall());
		callRef.value = buildCall({
			id: 'call-2',
			displayNumber: '+12023417843',
		});
		await nextTick();

		second.resolve(found('20', '21'));
		await flushPromises();
		first.resolve(found('10', '11'));
		await flushPromises();

		expect(ids(contacts)).toEqual([
			'20',
			'21',
		]);
		expect(isLoading.value).toBe(false);
	});

	it('shows nothing found when the search fails', async () => {
		getList.mockRejectedValue(new Error('network error'));

		const { contacts, isLoading } = setup(buildCall());
		await flushPromises();

		expect(ids(contacts)).toEqual([]);
		expect(isLoading.value).toBe(false);
	});

	it('shows nothing found when linking the only contact fails', async () => {
		getList.mockResolvedValue(found('15'));
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

		const { contacts, isLoading } = setup(
			buildCall({
				setContact: vi.fn().mockRejectedValue(new Error('socket error')),
			}),
		);
		await flushPromises();

		expect(ids(contacts)).toEqual([]);
		expect(isLoading.value).toBe(false);
		warn.mockRestore();
	});

	it('shows the only found contact right after linking it', async () => {
		getList.mockResolvedValue(found('15'));
		const call = buildCall();

		const { contacts } = setup(call);
		await flushPromises();

		expect(call.setContact).toHaveBeenCalledWith(15);
		expect(ids(contacts)).toEqual([
			'15',
		]);
	});

	it('takes a contact linked during the search instead of its result', async () => {
		const response = createDeferred<ContactsResponse>();
		getList.mockReturnValue(response.promise);
		const call = buildCall();

		get.mockResolvedValue(buildContact('99'));

		const { contacts, isLoading } = setup(call);
		// what the socket `set_contact` event does through the SDK's setContactId
		call.contact = {
			id: 99,
			hide: false,
		};
		await flushPromises();

		expect(ids(contacts)).toEqual([
			'99',
		]);
		expect(isLoading.value).toBe(false);

		response.resolve(found('15', '16'));
		await flushPromises();

		expect(ids(contacts)).toEqual([
			'99',
		]);
	});

	it('neither shows nor searches a contact the call hides', () => {
		const { contacts, isLoading, isContactHidden } = setup(
			buildCall({
				hideContact: true,
			}),
		);

		expect(isContactHidden.value).toBe(true);
		expect(ids(contacts)).toEqual([]);
		expect(isLoading.value).toBe(false);
		expect(getList).not.toHaveBeenCalled();
	});

	it('neither shows nor searches a contact when the system setting hides contacts', () => {
		settings[EngineSystemSettingName.WbtHideContact] = true;

		const { isContactHidden } = setup(buildCall());

		expect(isContactHidden.value).toBe(true);
		expect(getList).not.toHaveBeenCalled();
	});

	describe('selecting one of several found contacts', () => {
		it('links the chosen contact and shows only it', async () => {
			getList.mockResolvedValue(found('15', '16'));
			const call = buildCall();

			const { contacts, selectContact } = setup(call);
			await flushPromises();
			await selectContact(buildContact('16'));

			expect(call.setContact).toHaveBeenCalledWith(16);
			expect(ids(contacts)).toEqual([
				'16',
			]);
		});

		it('loads nothing when the chosen contact comes back from the socket', async () => {
			getList.mockResolvedValue(found('15', '16'));
			const call = buildCall();

			const { contacts, isLoading, selectContact } = setup(call);
			await flushPromises();
			await selectContact(buildContact('16'));
			call.contact = {
				id: 16,
				hide: false,
			};
			await nextTick();

			expect(get).not.toHaveBeenCalled();
			expect(isLoading.value).toBe(false);
			expect(ids(contacts)).toEqual([
				'16',
			]);
		});

		it('loads nothing when the link of a contact in no list comes from the socket before setContact resolves', async () => {
			getList.mockResolvedValue(found());
			const linking = createDeferred<object>();
			const call = buildCall({
				setContact: vi.fn().mockReturnValue(linking.promise),
			});

			const { contacts, isLoading, selectContact } = setup(call);
			await flushPromises();
			const link = selectContact(buildContact('42'));
			call.contact = {
				id: 42,
				hide: false,
			};
			await nextTick();

			expect(get).not.toHaveBeenCalled();
			expect(isLoading.value).toBe(false);
			expect(ids(contacts)).toEqual([
				'42',
			]);

			linking.resolve({});
			await link;

			expect(ids(contacts)).toEqual([
				'42',
			]);
		});

		it('keeps the found contacts when linking fails', async () => {
			getList.mockResolvedValue(found('15', '16'));
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
			const call = buildCall({
				setContact: vi.fn().mockRejectedValue(new Error('socket error')),
			});

			const { contacts, selectContact } = setup(call);
			await flushPromises();
			await selectContact(buildContact('16'));

			expect(ids(contacts)).toEqual([
				'15',
				'16',
			]);
			expect(warn).toHaveBeenCalled();
			warn.mockRestore();
		});

		it('lets the agent try again after a failure', async () => {
			getList.mockResolvedValue(found('15', '16'));
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
			const call = buildCall({
				setContact: vi
					.fn()
					.mockRejectedValueOnce(new Error('socket error'))
					.mockResolvedValueOnce({}),
			});

			const { contacts, selectContact } = setup(call);
			await flushPromises();
			await selectContact(buildContact('16'));
			await selectContact(buildContact('16'));

			expect(call.setContact).toHaveBeenCalledTimes(2);
			expect(ids(contacts)).toEqual([
				'16',
			]);
			warn.mockRestore();
		});

		it('ignores another select while linking is in progress', async () => {
			getList.mockResolvedValue(found('15', '16'));
			const linking = createDeferred<object>();
			const call = buildCall({
				setContact: vi.fn().mockReturnValue(linking.promise),
			});

			const { contacts, selectContact } = setup(call);
			await flushPromises();
			const first = selectContact(buildContact('15'));
			const second = selectContact(buildContact('16'));
			linking.resolve({});
			await Promise.all([
				first,
				second,
			]);

			expect(call.setContact).toHaveBeenCalledTimes(1);
			expect(call.setContact).toHaveBeenCalledWith(15);
			expect(ids(contacts)).toEqual([
				'15',
			]);
		});

		it('links a created contact once the select still linking answers, so it replaces the selected one', async () => {
			getList.mockResolvedValue(found('15', '16'));
			const linking = createDeferred<object>();
			const call = buildCall({
				setContact: vi
					.fn()
					.mockReturnValueOnce(linking.promise)
					.mockResolvedValue({}),
			});

			const { contacts, selectContact, linkCreatedContact } = setup(call);
			await flushPromises();
			const selecting = selectContact(buildContact('15'));
			const creating = linkCreatedContact(buildContact('42'));
			await flushPromises();

			expect(call.setContact).toHaveBeenCalledTimes(1);

			linking.resolve({});
			await Promise.all([
				selecting,
				creating,
			]);

			expect(call.setContact).toHaveBeenLastCalledWith(42);
			expect(ids(contacts)).toEqual([
				'42',
			]);
		});

		it('does not link a created contact that waited when another call was opened meanwhile', async () => {
			getList.mockResolvedValueOnce(found('15', '16'));
			const linking = createDeferred<object>();
			const call = buildCall({
				setContact: vi.fn().mockReturnValue(linking.promise),
			});

			const { selectContact, linkCreatedContact, callRef } = setup(call);
			await flushPromises();
			const selecting = selectContact(buildContact('15'));
			const creating = linkCreatedContact(buildContact('42'));

			getList.mockResolvedValueOnce(found('20', '21'));
			const secondCall = buildCall({
				id: 'call-2',
				displayNumber: '+12023417843',
			});
			callRef.value = secondCall;
			await flushPromises();
			linking.resolve({});
			await Promise.all([
				selecting,
				creating,
			]);

			expect(call.setContact).toHaveBeenCalledTimes(1);
			expect(secondCall.setContact).not.toHaveBeenCalled();
		});

		it('lets the agent select on another call while a link still hangs', async () => {
			getList.mockResolvedValueOnce(found('15', '16'));
			const firstCall = buildCall({
				setContact: vi.fn().mockReturnValue(new Promise(() => {})),
			});

			const { contacts, selectContact, callRef } = setup(firstCall);
			await flushPromises();
			void selectContact(buildContact('16'));

			getList.mockResolvedValueOnce(found('20', '21'));
			const secondCall = buildCall({
				id: 'call-2',
				displayNumber: '+12023417843',
			});
			callRef.value = secondCall;
			await flushPromises();
			await selectContact(buildContact('21'));

			expect(secondCall.setContact).toHaveBeenCalledWith(21);
			expect(ids(contacts)).toEqual([
				'21',
			]);
		});

		it('does not show the linked contact once another call is opened', async () => {
			getList.mockResolvedValueOnce(found('15', '16'));
			const linking = createDeferred<object>();
			const call = buildCall({
				setContact: vi.fn().mockReturnValue(linking.promise),
			});

			const { contacts, selectContact, callRef } = setup(call);
			await flushPromises();
			const selecting = selectContact(buildContact('16'));

			getList.mockResolvedValueOnce(found('20', '21'));
			callRef.value = buildCall({
				id: 'call-2',
				displayNumber: '+12023417843',
			});
			await flushPromises();
			linking.resolve({});
			await selecting;

			expect(ids(contacts)).toEqual([
				'20',
				'21',
			]);
		});
	});
	describe('search', () => {
		it('is no active search before the agent searches', async () => {
			getList.mockResolvedValueOnce(found());
			const { isSearchActive } = setup(buildCall());
			await flushPromises();

			expect(isSearchActive.value).toBe(false);
		});

		it.each([
			[
				ContactsSearchMode.NAME,
			],
			[
				ContactsSearchMode.DESTINATION,
			],
			[
				ContactsSearchMode.VARIABLES,
			],
		])('asks the contacts API to search the %s mode', async (searchMode) => {
			getList.mockResolvedValueOnce(found());
			const { search } = setup(buildCall());
			await flushPromises();

			getList.mockResolvedValueOnce(found());
			await search({
				query: ' sarah ',
				searchMode,
			});

			expect(getList).toHaveBeenLastCalledWith(
				expect.objectContaining({
					[searchMode]: 'sarah',
					size: 100,
					fields: CONTACT_FIELDS,
				}),
			);
		});

		it('shows the contacts the search found instead of the identified ones', async () => {
			getList.mockResolvedValueOnce(found());
			const { contacts, isSearchActive, search } = setup(buildCall());
			await flushPromises();

			getList.mockResolvedValueOnce(found('31', '32'));
			await search({
				query: 'sarah',
				searchMode: ContactsSearchMode.NAME,
			});

			expect(isSearchActive.value).toBe(true);
			expect(ids(contacts)).toEqual([
				'31',
				'32',
			]);
		});

		it('is an active search with nothing in it when nothing is found', async () => {
			getList.mockResolvedValueOnce(found());
			const { contacts, isSearchActive, search } = setup(buildCall());
			await flushPromises();

			getList.mockResolvedValueOnce(found());
			await search({
				query: 'nobody',
				searchMode: ContactsSearchMode.NAME,
			});

			expect(isSearchActive.value).toBe(true);
			expect(ids(contacts)).toEqual([]);
		});

		it('links nothing to the call, even for the only match', async () => {
			getList.mockResolvedValueOnce(found());
			const call = buildCall();
			const { search } = setup(call);
			await flushPromises();

			getList.mockResolvedValueOnce(found('31'));
			await search({
				query: 'sarah',
				searchMode: ContactsSearchMode.NAME,
			});

			expect(call.setContact).not.toHaveBeenCalled();
		});

		it('is loading while the search runs', async () => {
			getList.mockResolvedValueOnce(found());
			const { isLoading, search } = setup(buildCall());
			await flushPromises();

			const searching = createDeferred<ContactsResponse>();
			getList.mockReturnValueOnce(searching.promise);
			const running = search({
				query: 'sarah',
				searchMode: ContactsSearchMode.NAME,
			});

			expect(isLoading.value).toBe(true);

			searching.resolve(found('31'));
			await running;

			expect(isLoading.value).toBe(false);
		});

		it('does not search for a blank query and ends an active search', async () => {
			getList.mockResolvedValueOnce(found());
			const { isSearchActive, search } = setup(buildCall());
			await flushPromises();
			getList.mockResolvedValueOnce(found('31'));
			await search({
				query: 'sarah',
				searchMode: ContactsSearchMode.NAME,
			});
			getList.mockClear();

			await search({
				query: '   ',
				searchMode: ContactsSearchMode.NAME,
			});

			expect(getList).not.toHaveBeenCalled();
			expect(isSearchActive.value).toBe(false);
		});

		it('goes back to the identified contacts once the query is cleared', async () => {
			getList.mockResolvedValueOnce(found('15', '16'));
			const { contacts, isSearchActive, search } = setup(buildCall());
			await flushPromises();
			getList.mockResolvedValueOnce(found('31'));
			await search({
				query: 'sarah',
				searchMode: ContactsSearchMode.NAME,
			});

			await search({
				query: '',
				searchMode: ContactsSearchMode.NAME,
			});

			expect(isSearchActive.value).toBe(false);
			expect(ids(contacts)).toEqual([
				'15',
				'16',
			]);
		});

		it('shows the answer of the latest search only', async () => {
			getList.mockResolvedValueOnce(found());
			const { contacts, search } = setup(buildCall());
			await flushPromises();

			const first = createDeferred<ContactsResponse>();
			getList.mockReturnValueOnce(first.promise);
			const firstSearch = search({
				query: 'sa',
				searchMode: ContactsSearchMode.NAME,
			});
			getList.mockResolvedValueOnce(found('32'));
			await search({
				query: 'sarah',
				searchMode: ContactsSearchMode.NAME,
			});
			first.resolve(found('31'));
			await firstSearch;

			expect(ids(contacts)).toEqual([
				'32',
			]);
		});

		it('ends the search when another call is opened', async () => {
			getList.mockResolvedValueOnce(found());
			const { isSearchActive, search, callRef } = setup(buildCall());
			await flushPromises();
			getList.mockResolvedValueOnce(found('31'));
			await search({
				query: 'sarah',
				searchMode: ContactsSearchMode.NAME,
			});

			getList.mockResolvedValueOnce(found());
			callRef.value = buildCall({
				id: 'call-2',
			});
			await flushPromises();

			expect(isSearchActive.value).toBe(false);
		});

		it('ends the search and shows the identified contacts when the search fails', async () => {
			getList.mockResolvedValueOnce(found('15', '16'));
			const { contacts, isLoading, isSearchActive, search } = setup(
				buildCall(),
			);
			await flushPromises();

			getList.mockRejectedValueOnce(new Error('network error'));
			await search({
				query: 'sarah',
				searchMode: ContactsSearchMode.NAME,
			});

			expect(isSearchActive.value).toBe(false);
			expect(isLoading.value).toBe(false);
			expect(ids(contacts)).toEqual([
				'15',
				'16',
			]);
		});

		it('ends the search when a contact is linked to the call meanwhile', async () => {
			getList.mockResolvedValueOnce(found());
			const call = buildCall();
			const { contacts, isSearchActive, search } = setup(call);
			await flushPromises();
			getList.mockResolvedValueOnce(found('31', '32'));
			await search({
				query: 'sarah',
				searchMode: ContactsSearchMode.NAME,
			});

			get.mockResolvedValue(buildContact('99'));
			call.contact = {
				id: 99,
				hide: false,
			};
			await flushPromises();

			expect(isSearchActive.value).toBe(false);
			expect(ids(contacts)).toEqual([
				'99',
			]);
		});

		it('ends the search once the selected contact is linked', async () => {
			getList.mockResolvedValueOnce(found('15', '16'));
			const { contacts, isSearchActive, search, selectContact } = setup(
				buildCall(),
			);
			await flushPromises();
			getList.mockResolvedValueOnce(found('31', '32'));
			await search({
				query: 'sarah',
				searchMode: ContactsSearchMode.NAME,
			});

			await selectContact(buildContact('32'));

			expect(isSearchActive.value).toBe(false);
			expect(ids(contacts)).toEqual([
				'32',
			]);
		});

		it('loads nothing when the link of a searched contact comes from the socket before setContact resolves', async () => {
			getList.mockResolvedValueOnce(found('15', '16'));
			const linking = createDeferred<object>();
			const call = buildCall({
				setContact: vi.fn().mockReturnValue(linking.promise),
			});
			const { contacts, isLoading, isSearchActive, search, selectContact } =
				setup(call);
			await flushPromises();
			getList.mockResolvedValueOnce(found('31', '32'));
			await search({
				query: 'sarah',
				searchMode: ContactsSearchMode.NAME,
			});

			const selecting = selectContact(buildContact('32'));
			// the SDK does not order the `set_contact` event and the request's reply
			call.contact = {
				id: 32,
				hide: false,
			};
			await flushPromises();

			expect(get).not.toHaveBeenCalled();
			expect(isLoading.value).toBe(false);
			expect(isSearchActive.value).toBe(false);
			expect(ids(contacts)).toEqual([
				'32',
			]);

			linking.resolve({});
			await selecting;

			expect(ids(contacts)).toEqual([
				'32',
			]);
		});
	});

	describe('reloading a contact the card changed', () => {
		it('puts the reloaded contact in place of the found one, keeping the others', async () => {
			getList.mockResolvedValueOnce(found('15', '16'));
			const { contacts, reloadContact } = setup(buildCall());
			await flushPromises();
			const fresh = {
				...buildContact('16'),
				about: 'reloaded',
			};
			get.mockResolvedValueOnce(fresh);

			await reloadContact('16');

			expect(contacts.value).toEqual([
				buildContact('15'),
				fresh,
			]);
			expect(get).toHaveBeenCalledWith({
				itemId: '16',
			});
		});

		it('puts the reloaded contact in the agent search result too, and keeps it once the query is cleared', async () => {
			getList.mockResolvedValueOnce(found('15', '16'));
			const { contacts, isSearchActive, search, reloadContact } = setup(
				buildCall(),
			);
			await flushPromises();
			getList.mockResolvedValueOnce(found('16', '31'));
			await search({
				query: 'sarah',
				searchMode: ContactsSearchMode.NAME,
			});
			const fresh = {
				...buildContact('16'),
				about: 'reloaded',
			};
			get.mockResolvedValueOnce(fresh);

			await reloadContact('16');

			expect(isSearchActive.value).toBe(true);
			expect(contacts.value).toEqual([
				fresh,
				buildContact('31'),
			]);

			await search({
				query: '',
				searchMode: ContactsSearchMode.NAME,
			});

			expect(contacts.value).toEqual([
				buildContact('15'),
				fresh,
			]);
		});

		it('keeps the contact as it is when the reload fails', async () => {
			getList.mockResolvedValueOnce(found('15', '16'));
			const { contacts, isLoading, reloadContact } = setup(buildCall());
			await flushPromises();
			get.mockRejectedValueOnce(new Error('network error'));

			await reloadContact('16');

			expect(isLoading.value).toBe(false);
			expect(ids(contacts)).toEqual([
				'15',
				'16',
			]);
		});
	});
});
