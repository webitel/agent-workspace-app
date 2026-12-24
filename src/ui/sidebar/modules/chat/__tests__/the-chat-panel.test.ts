import { flushPromises, mount } from '@vue/test-utils';
import { ContactsAPI } from '@webitel/api-services/api';
import type { WebitelContactsContact } from '@webitel/api-services/gen/models';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive, ref, shallowRef } from 'vue';
import type { Task } from 'webitel-sdk';

import type { IThread } from '../../../../../features/chats/types/ChatSession.types';

vi.mock('@webitel/ui-sdk/components', () => ({
	WtButton: {
		name: 'WtButton',
		emits: [
			'click',
		],
		template: '<button @click="$emit(\'click\')"><slot /></button>',
	},
}));

vi.mock(
	'../../../../../features/chats/modules/info/components/chat-info-panel.vue',
	() => ({
		default: {
			name: 'ChatInfoPanel',
			props: [
				'content',
			],
			template: '<div class="chat-info-panel-stub" />',
		},
	}),
);

const sessionThread = shallowRef<IThread | null>(null);
const sessionThreadIds: string[] = [];

// the session's own loading is covered by its store's tests
vi.mock('../../../../../features/chats/store/chat-session', () => ({
	useChatSessionStore: (threadId: string) => {
		sessionThreadIds.push(threadId);
		return {
			get thread() {
				return sessionThread.value;
			},
		};
	},
}));

const processing = reactive({
	isPostProcessing: false,
});

// only whether the chat has ended is read here
vi.mock('../../../../../features/processing/store/processing', () => ({
	useProcessingStore: () => processing,
}));

vi.mock('@webitel/api-services/api', async (importOriginal) => ({
	...(await importOriginal<typeof import('@webitel/api-services/api')>()),
	ContactsAPI: {
		get: vi.fn(),
	},
}));

const getContact = vi.mocked(ContactsAPI.get);

const createdContact: WebitelContactsContact = {
	id: '42',
	name: {
		commonName: 'Jane Doe',
	},
};

const chatContact = {
	contacts: ref<WebitelContactsContact[]>([]),
	isLoading: ref(false),
	isContactHidden: ref(false),
	isLinkedContactUnavailable: ref(false),
	isSearchActive: ref(false),
	hasBoundContact: ref(true),
	selectContact: vi.fn(),
	bindCreatedContact: vi.fn(),
	reloadContact: vi.fn(),
	search: vi.fn(),
};
let contactThreadId: (() => string) | undefined;

// loading the chat's contact is covered by the composable's own tests
vi.mock(
	'../../../../../features/chats/modules/contact/composables/useChatContact',
	() => ({
		useChatContact: (threadId: () => string) => {
			contactThreadId = threadId;
			return chatContact;
		},
	}),
);

vi.mock('../../../components/contact/contact-identification.vue', () => ({
	default: {
		name: 'ContactIdentification',
		props: [
			'contacts',
			'isLoading',
			'isLinkedContactUnavailable',
			'canSelectLoneContact',
			'canSelect',
			'canSearch',
			'canAddCommunication',
			'isSearchActive',
		],
		emits: [
			'select',
			'changed',
			'search',
		],
		template:
			'<div class="contact-identification-stub"><slot name="actions" /></div>',
	},
}));

vi.mock('../../../components/contact/contact-create-form.vue', () => ({
	default: {
		name: 'ContactCreateForm',
		props: [
			'isSaving',
			'initialDraft',
		],
		emits: [
			'submit',
			'cancel',
		],
		template: '<div class="contact-create-form-stub" />',
	},
}));

const creation = {
	isSaving: ref(false),
	createContact: vi.fn<() => Promise<string | null>>(),
};
vi.mock('../../../components/contact/composables/useContactCreation', () => ({
	useContactCreation: () => creation,
}));

const { default: TheChatPanel } = await import('../the-chat-panel.vue');

const draft = {
	name: 'Jane Doe',
	phoneNumber: '',
	email: '',
	timezone: null,
	owner: null,
	labels: [],
	description: '',
};

// accepted and not ended: a live chat
const activeTask = {
	channel: 'im',
	queue: {
		id: 1,
		name: 'Support',
	},
	createdAt: 1_700_000_000_000,
	offeringAt: 1_700_000_010_000,
	bridgedAt: 1_700_000_020_000,
	closedAt: 0,
	thread: {
		id: 'thread-1',
		members: [],
	},
} as unknown as Task;

// offered and not taken yet
const offeredTask = {
	...activeTask,
	bridgedAt: 0,
} as unknown as Task;

const mountPanel = (task: Task = activeTask) =>
	mount(TheChatPanel, {
		props: {
			task,
			threadId: 'thread-1',
		},
	});

type Wrapper = ReturnType<typeof mountPanel>;

const findIdentification = (wrapper: Wrapper) =>
	wrapper.findComponent({
		name: 'ContactIdentification',
	});

const findCreateForm = (wrapper: Wrapper) =>
	wrapper.findComponent({
		name: 'ContactCreateForm',
	});

const findCreateButton = (wrapper: Wrapper) =>
	wrapper.findComponent({
		name: 'WtButton',
	});

const openCreateForm = async (wrapper: Wrapper) => {
	await findCreateButton(wrapper).trigger('click');
};

describe('the-chat-panel', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		sessionThread.value = null;
		processing.isPostProcessing = false;
		chatContact.isContactHidden.value = false;
		creation.isSaving.value = false;
	});

	it("shows the chat's info from its task", () => {
		const wrapper = mountPanel();

		expect(
			wrapper
				.findComponent({
					name: 'ChatInfoPanel',
				})
				.props('content'),
		).toMatchObject({
			queueName: 'Support',
			acceptedAt: 1_700_000_020_000,
		});
	});

	it("reads the chat's session thread once the session has it", async () => {
		const wrapper = mountPanel();

		sessionThread.value = {
			id: 'thread-1',
			channel: {
				name: 'Support bot',
			},
			members: [],
		} as unknown as IThread;
		await nextTick();

		expect(sessionThreadIds).toContain('thread-1');
		expect(
			wrapper
				.findComponent({
					name: 'ChatInfoPanel',
				})
				.props('content'),
		).toMatchObject({
			channel: 'Support bot',
		});
	});

	it('loads the contact of the given chat', () => {
		mountPanel();

		expect(contactThreadId?.()).toBe('thread-1');
	});

	it('lets the agent select, search, add to and create a contact in an accepted chat', () => {
		const wrapper = mountPanel();

		expect(findIdentification(wrapper).props()).toMatchObject({
			canSelect: true,
			canSearch: true,
			canAddCommunication: true,
		});
		expect(findCreateButton(wrapper).exists()).toBe(true);
	});

	it('only previews the contact of an offer', () => {
		const wrapper = mountPanel(offeredTask);

		expect(findIdentification(wrapper).props()).toMatchObject({
			canSelect: false,
			canSearch: false,
			canAddCommunication: false,
		});
		expect(findCreateButton(wrapper).exists()).toBe(false);
	});

	it('only shows the contact once the chat has ended', () => {
		processing.isPostProcessing = true;
		const wrapper = mountPanel();

		expect(findIdentification(wrapper).props('canSelect')).toBe(false);
		expect(findCreateButton(wrapper).exists()).toBe(false);
	});

	it('lets the block select a lone candidate while the chat has no bound contact', async () => {
		chatContact.hasBoundContact.value = false;
		const wrapper = mountPanel();

		expect(findIdentification(wrapper).props('canSelectLoneContact')).toBe(
			true,
		);

		chatContact.hasBoundContact.value = true;
		await nextTick();

		expect(findIdentification(wrapper).props('canSelectLoneContact')).toBe(
			false,
		);
	});

	it('shows neither the block nor CREATE when the contact is hidden', () => {
		chatContact.isContactHidden.value = true;
		const wrapper = mountPanel();

		expect(findIdentification(wrapper).exists()).toBe(false);
		expect(findCreateButton(wrapper).exists()).toBe(false);
	});

	it('binds the contact selected in the block', () => {
		const wrapper = mountPanel();

		findIdentification(wrapper).vm.$emit('select', createdContact);

		expect(chatContact.selectContact).toHaveBeenCalledWith(createdContact);
	});

	it('passes the search up to the chat contact', () => {
		const wrapper = mountPanel();
		const request = {
			query: 'Jane',
			searchMode: 'name',
		};

		findIdentification(wrapper).vm.$emit('search', request);

		expect(chatContact.search).toHaveBeenCalledWith(request);
	});

	it("starts the create form with the chat client's name and phone", async () => {
		sessionThread.value = {
			id: 'thread-1',
			members: [
				{
					contact: {
						name: 'Jane Doe',
						phone: '+380501234567',
						iss: 'telegram',
					},
				},
			],
		} as unknown as IThread;
		const wrapper = mountPanel();

		await openCreateForm(wrapper);

		expect(findIdentification(wrapper).exists()).toBe(false);
		expect(findCreateForm(wrapper).props('initialDraft')).toEqual({
			name: 'Jane Doe',
			phoneNumber: '+380501234567',
		});
	});

	it('binds the created contact to the chat and closes the form', async () => {
		creation.createContact.mockResolvedValue('42');
		getContact.mockResolvedValue(createdContact);
		const wrapper = mountPanel();
		await openCreateForm(wrapper);

		findCreateForm(wrapper).vm.$emit('submit', draft);
		await flushPromises();

		expect(getContact).toHaveBeenCalledWith({
			itemId: '42',
		});
		expect(chatContact.bindCreatedContact).toHaveBeenCalledWith(createdContact);
		expect(findCreateForm(wrapper).exists()).toBe(false);
	});

	it('keeps the create form open when the contact was not created', async () => {
		creation.createContact.mockResolvedValue(null);
		const wrapper = mountPanel();
		await openCreateForm(wrapper);

		findCreateForm(wrapper).vm.$emit('submit', draft);
		await flushPromises();

		expect(chatContact.bindCreatedContact).not.toHaveBeenCalled();
		expect(findCreateForm(wrapper).exists()).toBe(true);
	});

	it('does not bind the created contact to another chat opened meanwhile', async () => {
		let resolveCreated!: (id: string) => void;
		creation.createContact.mockReturnValue(
			new Promise((resolve) => {
				resolveCreated = resolve;
			}),
		);
		const wrapper = mountPanel();
		await openCreateForm(wrapper);

		findCreateForm(wrapper).vm.$emit('submit', draft);
		await wrapper.setProps({
			threadId: 'thread-2',
		});
		resolveCreated('42');
		await flushPromises();

		expect(chatContact.bindCreatedContact).not.toHaveBeenCalled();
	});

	it('closes the create form when the chat ends', async () => {
		const wrapper = mountPanel();
		await openCreateForm(wrapper);

		processing.isPostProcessing = true;
		await nextTick();

		expect(findCreateForm(wrapper).exists()).toBe(false);
	});

	it('closes the create form when another chat is opened', async () => {
		const wrapper = mountPanel();
		await openCreateForm(wrapper);

		await wrapper.setProps({
			threadId: 'thread-2',
		});

		expect(findCreateForm(wrapper).exists()).toBe(false);
	});
});
