import { flushPromises } from '@vue/test-utils';
import { ContactsAPI, ContactsSearchMode } from '@webitel/api-services/api';
import {
	EngineSystemSettingName,
	type WebitelContactsContact,
} from '@webitel/api-services/gen/models';
import { WebitelImApiGatewayV1CrmContactSource as CrmContactSource } from '@webitel/api-services/gen-wire/models';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type EffectScope, effectScope, type Ref, reactive, ref } from 'vue';

import { CONTACT_FIELDS } from '../../../../../../ui/sidebar/components/contact/constants/contactFields';
import {
	loadThreadContactCandidates,
	setThreadCrmContact,
} from '../../api/threadCrmContact';
import { useChatContact } from '../useChatContact';

vi.mock('@webitel/api-services/api', async (importOriginal) => ({
	...(await importOriginal<typeof import('@webitel/api-services/api')>()),
	ContactsAPI: {
		getList: vi.fn(),
		get: vi.fn(),
	},
}));

vi.mock('../../api/threadCrmContact', () => ({
	loadThreadContactCandidates: vi.fn(),
	setThreadCrmContact: vi.fn(),
}));

const settings = reactive<Record<string, unknown>>({});

vi.mock('../../../../../system-settings/store/systemSettings', () => ({
	useSystemSettingsStore: () => ({
		settings,
	}),
}));

const getList = vi.mocked(ContactsAPI.getList);
const get = vi.mocked(ContactsAPI.get);
const loadCandidates = vi.mocked(loadThreadContactCandidates);
const setCrmContact = vi.mocked(setThreadCrmContact);

const buildContact = (id: string): WebitelContactsContact => ({
	id,
	name: {
		commonName: `Contact ${id}`,
	},
});

const ids = (contacts: Ref<WebitelContactsContact[]>) =>
	contacts.value.map(({ id }) => id);

const createDeferred = <T>() => {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>((resolvePromise) => {
		resolve = resolvePromise;
	});
	return {
		promise,
		resolve,
	};
};

const withTwoCandidates = () => {
	loadCandidates.mockResolvedValue({
		candidateIds: [
			'9',
			'3',
		],
	});
	getList.mockResolvedValue({
		items: [
			buildContact('9'),
			buildContact('3'),
		],
		next: false,
	});
};

let scope: EffectScope;

const setup = (threadId: Ref<string> = ref('thread-1')) => {
	scope = effectScope();
	const result = scope.run(() => useChatContact(threadId));
	if (!result) throw new Error('useChatContact returned nothing');
	return result;
};

describe('useChatContact', () => {
	beforeEach(() => {
		setCrmContact.mockResolvedValue(undefined);
	});

	afterEach(() => {
		scope?.stop();
		vi.clearAllMocks();
		for (const key of Object.keys(settings)) delete settings[key];
	});

	it('shows the contact bound to the thread, loaded by its id', async () => {
		loadCandidates.mockResolvedValue({
			candidateIds: [
				'7',
				'8',
			],
			crmContactId: '7',
		});
		get.mockResolvedValue(buildContact('7'));

		const { contacts, isUnlinked } = setup();
		await flushPromises();

		expect(loadCandidates).toHaveBeenCalledWith('thread-1');
		expect(get).toHaveBeenCalledWith({
			itemId: '7',
		});
		expect(ids(contacts)).toEqual([
			'7',
		]);
		expect(isUnlinked.value).toBe(false);
	});

	it("shows the candidates in the backend's order, verified first, when none is bound", async () => {
		loadCandidates.mockResolvedValue({
			candidateIds: [
				'9',
				'3',
			],
		});
		getList.mockResolvedValue({
			items: [
				buildContact('3'),
				buildContact('9'),
			],
			next: false,
		});

		const { contacts, isUnlinked } = setup();
		await flushPromises();

		expect(getList).toHaveBeenCalledWith({
			id: [
				'9',
				'3',
			],
			size: 2,
			fields: CONTACT_FIELDS,
		});
		expect(ids(contacts)).toEqual([
			'9',
			'3',
		]);
		expect(isUnlinked.value).toBe(true);
	});

	it('shows no contact when the backend found none, and loads no contacts', async () => {
		loadCandidates.mockResolvedValue({
			candidateIds: [],
		});

		const { contacts, isLinkedContactUnavailable } = setup();
		await flushPromises();

		expect(getList).not.toHaveBeenCalled();
		expect(contacts.value).toEqual([]);
		expect(isLinkedContactUnavailable.value).toBe(false);
	});

	it('marks the bound contact unavailable, not unknown, when it fails to load', async () => {
		loadCandidates.mockResolvedValue({
			candidateIds: [],
			crmContactId: '7',
		});
		get.mockRejectedValue(new Error('forbidden'));

		const { contacts, isLinkedContactUnavailable } = setup();
		await flushPromises();

		expect(contacts.value).toEqual([]);
		expect(isLinkedContactUnavailable.value).toBe(true);
	});

	it('shows no contact when the candidates fail to load', async () => {
		loadCandidates.mockRejectedValue(new Error('network'));

		const { contacts, isLinkedContactUnavailable, isLoading } = setup();
		await flushPromises();

		expect(contacts.value).toEqual([]);
		expect(isLinkedContactUnavailable.value).toBe(false);
		expect(isLoading.value).toBe(false);
	});

	it('neither shows nor looks for a contact the system setting hides', async () => {
		settings[EngineSystemSettingName.WbtHideContact] = true;

		const { contacts, isContactHidden } = setup();
		await flushPromises();

		expect(isContactHidden.value).toBe(true);
		expect(loadCandidates).not.toHaveBeenCalled();
		expect(contacts.value).toEqual([]);
	});

	it('identifies the contact again when another chat is opened', async () => {
		loadCandidates.mockResolvedValue({
			candidateIds: [],
		});
		const threadId = ref('thread-1');
		setup(threadId);
		await flushPromises();

		threadId.value = 'thread-2';
		await flushPromises();

		expect(loadCandidates).toHaveBeenLastCalledWith('thread-2');
	});

	it('binds a selected candidate as selected and shows it as the chat contact', async () => {
		loadCandidates.mockResolvedValue({
			candidateIds: [
				'9',
				'3',
			],
		});
		getList.mockResolvedValue({
			items: [
				buildContact('9'),
				buildContact('3'),
			],
			next: false,
		});
		const { contacts, isUnlinked, selectContact } = setup();
		await flushPromises();

		await selectContact(buildContact('3'));

		expect(setCrmContact).toHaveBeenCalledWith(
			'thread-1',
			'3',
			CrmContactSource.CrmContactSourceSelected,
		);
		expect(ids(contacts)).toEqual([
			'3',
		]);
		expect(isUnlinked.value).toBe(false);
	});

	it('binds a contact the agent searched for as searched', async () => {
		loadCandidates.mockResolvedValue({
			candidateIds: [],
		});
		getList.mockResolvedValue({
			items: [
				buildContact('5'),
			],
			next: false,
		});
		const { search, selectContact, isSearchActive } = setup();
		await flushPromises();

		await search({
			query: 'Anna',
			searchMode: ContactsSearchMode.NAME,
		});
		expect(isSearchActive.value).toBe(true);

		await selectContact(buildContact('5'));

		expect(setCrmContact).toHaveBeenCalledWith(
			'thread-1',
			'5',
			CrmContactSource.CrmContactSourceSearched,
		);
		expect(isSearchActive.value).toBe(false);
	});

	it('binds a contact created in the panel as created', async () => {
		loadCandidates.mockResolvedValue({
			candidateIds: [],
		});
		const { contacts, bindCreatedContact } = setup();
		await flushPromises();

		await bindCreatedContact(buildContact('11'));

		expect(setCrmContact).toHaveBeenCalledWith(
			'thread-1',
			'11',
			CrmContactSource.CrmContactSourceCreated,
		);
		expect(ids(contacts)).toEqual([
			'11',
		]);
	});

	it('ignores another select while binding is in progress', async () => {
		withTwoCandidates();
		const binding = createDeferred<void>();
		setCrmContact.mockReturnValueOnce(binding.promise);
		const { contacts, selectContact } = setup();
		await flushPromises();

		const first = selectContact(buildContact('9'));
		const second = selectContact(buildContact('3'));
		binding.resolve();
		await Promise.all([
			first,
			second,
		]);

		expect(setCrmContact).toHaveBeenCalledTimes(1);
		expect(ids(contacts)).toEqual([
			'9',
		]);
	});

	it('binds a created contact once the select still binding answers, so it replaces the selected one', async () => {
		withTwoCandidates();
		const binding = createDeferred<void>();
		setCrmContact.mockReturnValueOnce(binding.promise);
		const { contacts, selectContact, bindCreatedContact } = setup();
		await flushPromises();

		const selecting = selectContact(buildContact('9'));
		const creating = bindCreatedContact(buildContact('11'));
		await flushPromises();
		expect(setCrmContact).toHaveBeenCalledTimes(1);

		binding.resolve();
		await Promise.all([
			selecting,
			creating,
		]);

		expect(setCrmContact).toHaveBeenLastCalledWith(
			'thread-1',
			'11',
			CrmContactSource.CrmContactSourceCreated,
		);
		expect(ids(contacts)).toEqual([
			'11',
		]);
	});

	it('does not bind a created contact that waited when another chat was opened meanwhile', async () => {
		withTwoCandidates();
		const binding = createDeferred<void>();
		setCrmContact.mockReturnValueOnce(binding.promise);
		const threadId = ref('thread-1');
		const { selectContact, bindCreatedContact } = setup(threadId);
		await flushPromises();

		const selecting = selectContact(buildContact('9'));
		const creating = bindCreatedContact(buildContact('11'));
		threadId.value = 'thread-2';
		await flushPromises();
		binding.resolve();
		await Promise.all([
			selecting,
			creating,
		]);

		expect(setCrmContact).toHaveBeenCalledTimes(1);
	});

	it('keeps the candidates to try again when binding fails', async () => {
		loadCandidates.mockResolvedValue({
			candidateIds: [
				'9',
				'3',
			],
		});
		getList.mockResolvedValue({
			items: [
				buildContact('9'),
				buildContact('3'),
			],
			next: false,
		});
		setCrmContact.mockRejectedValue(new Error('forbidden'));
		const { contacts, selectContact } = setup();
		await flushPromises();

		await selectContact(buildContact('3'));

		expect(ids(contacts)).toEqual([
			'9',
			'3',
		]);
	});

	it('searches contacts by the chosen mode and ends the search on an empty query', async () => {
		loadCandidates.mockResolvedValue({
			candidateIds: [],
		});
		getList.mockResolvedValue({
			items: [
				buildContact('5'),
			],
			next: false,
		});
		const { contacts, isSearchActive, search } = setup();
		await flushPromises();

		await search({
			query: ' Anna ',
			searchMode: ContactsSearchMode.NAME,
		});

		expect(getList).toHaveBeenCalledWith({
			[ContactsSearchMode.NAME]: 'Anna',
			size: 100,
			fields: CONTACT_FIELDS,
		});
		expect(ids(contacts)).toEqual([
			'5',
		]);

		await search({
			query: '  ',
			searchMode: ContactsSearchMode.NAME,
		});

		expect(isSearchActive.value).toBe(false);
		expect(contacts.value).toEqual([]);
	});
});
