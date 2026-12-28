import { flushPromises } from '@vue/test-utils';
import { ContactsAPI } from '@webitel/api-services/api';
import type { WebitelContactsContact } from '@webitel/api-services/gen/models';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type EffectScope, effectScope, nextTick, ref } from 'vue';

import type { NewContactDraft } from '../../contact-create-form.types';
import { useContactCreationForm } from '../useContactCreationForm';

vi.mock('@webitel/api-services/api', async (importOriginal) => ({
	...(await importOriginal<typeof import('@webitel/api-services/api')>()),
	ContactsAPI: {
		get: vi.fn(),
	},
}));

const creation = {
	isSaving: ref(false),
	createContact: vi.fn<() => Promise<string | null>>(),
};

// saving the draft itself is covered by useContactCreation's own tests
vi.mock('../useContactCreation', () => ({
	useContactCreation: () => creation,
}));

const getContact = vi.mocked(ContactsAPI.get);

const draft: NewContactDraft = {
	name: 'Jane Doe',
	phoneNumber: '',
	email: '',
	timezone: null,
	owner: null,
	labels: [],
	description: '',
};

const createdContact: WebitelContactsContact = {
	id: '42',
	name: {
		commonName: 'Jane Doe',
	},
};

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

let scope: EffectScope;

const setup = () => {
	const communicationId = ref('call-1');
	const isActive = ref(true);
	const link = vi.fn<(contact: WebitelContactsContact) => Promise<void>>();
	link.mockResolvedValue(undefined);
	scope = effectScope();
	const form = scope.run(() =>
		useContactCreationForm({
			communicationId,
			isActive,
			link,
		}),
	);
	if (!form) throw new Error('useContactCreationForm returned nothing');
	return {
		...form,
		communicationId,
		isActive,
		link,
	};
};

describe('useContactCreationForm', () => {
	afterEach(() => {
		scope?.stop();
		vi.clearAllMocks();
		creation.isSaving.value = false;
	});

	it('opens and closes the form', () => {
		const { isCreateFormOpen, openCreateForm, closeCreateForm } = setup();

		openCreateForm();
		expect(isCreateFormOpen.value).toBe(true);

		closeCreateForm();
		expect(isCreateFormOpen.value).toBe(false);
	});

	it('links the created contact, loaded by its id, and closes the form', async () => {
		creation.createContact.mockResolvedValue('42');
		getContact.mockResolvedValue(createdContact);
		const { isCreateFormOpen, openCreateForm, saveContact, link } = setup();
		openCreateForm();

		await saveContact(draft);

		expect(getContact).toHaveBeenCalledWith({
			itemId: '42',
		});
		expect(link).toHaveBeenCalledWith(createdContact);
		expect(isCreateFormOpen.value).toBe(false);
	});

	it('keeps the form open when nothing was created', async () => {
		creation.createContact.mockResolvedValue(null);
		const { isCreateFormOpen, openCreateForm, saveContact, link } = setup();
		openCreateForm();

		await saveContact(draft);

		expect(link).not.toHaveBeenCalled();
		expect(isCreateFormOpen.value).toBe(true);
	});

	it('keeps the form saving until the created contact is linked', async () => {
		creation.createContact.mockResolvedValue('42');
		getContact.mockResolvedValue(createdContact);
		const linking = createDeferred<void>();
		const { isCreateFormSaving, openCreateForm, saveContact, link } = setup();
		link.mockReturnValue(linking.promise);
		openCreateForm();

		const saving = saveContact(draft);
		await flushPromises();
		expect(isCreateFormSaving.value).toBe(true);

		linking.resolve();
		await saving;
		expect(isCreateFormSaving.value).toBe(false);
	});

	it('leaves the created contact unlinked and closes the form when it fails to load', async () => {
		creation.createContact.mockResolvedValue('42');
		getContact.mockRejectedValue(new Error('forbidden'));
		const { isCreateFormOpen, openCreateForm, saveContact, link } = setup();
		openCreateForm();

		await saveContact(draft);

		expect(link).not.toHaveBeenCalled();
		expect(isCreateFormOpen.value).toBe(false);
	});

	it('does not link the created contact to another communication opened meanwhile', async () => {
		const created = createDeferred<string | null>();
		creation.createContact.mockReturnValue(created.promise);
		const { communicationId, openCreateForm, saveContact, link } = setup();
		openCreateForm();

		const saving = saveContact(draft);
		communicationId.value = 'call-2';
		created.resolve('42');
		await saving;

		expect(getContact).not.toHaveBeenCalled();
		expect(link).not.toHaveBeenCalled();
	});

	it('does not link the created contact to a communication that has ended meanwhile', async () => {
		creation.createContact.mockResolvedValue('42');
		const loaded = createDeferred<WebitelContactsContact>();
		getContact.mockReturnValue(loaded.promise);
		const { isActive, openCreateForm, saveContact, link } = setup();
		openCreateForm();

		const saving = saveContact(draft);
		await flushPromises();
		isActive.value = false;
		loaded.resolve(createdContact);
		await saving;

		expect(link).not.toHaveBeenCalled();
	});

	it('closes the form when another communication is opened', async () => {
		const { communicationId, isCreateFormOpen, openCreateForm } = setup();
		openCreateForm();

		communicationId.value = 'call-2';
		await nextTick();

		expect(isCreateFormOpen.value).toBe(false);
	});

	it('closes the form when the communication ends', async () => {
		const { isActive, isCreateFormOpen, openCreateForm } = setup();
		openCreateForm();

		isActive.value = false;
		await nextTick();

		expect(isCreateFormOpen.value).toBe(false);
	});
});
