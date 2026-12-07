import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { WtButton } from '@webitel/ui-sdk/components';
import { setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import ContactCardById from '../../../components/contact/contact-card-by-id.vue';
import ContactCardUnknown from '../../../components/contact/contact-card-unknown.vue';
import ContactCreateForm from '../../../components/contact/contact-create-form.vue';
import ContactPanelEmpty from '../../../components/contact/contact-panel-empty.vue';
import SidebarSectionHeader from '../../../components/sidebar-section-header.vue';
import { useSidebarSelectionStore } from '../../../store/sidebar-selection';
import TheContactsPanel from '../the-contacts-panel.vue';

const ContactPanelEmptyStub = {
	props: [
		'title',
		'text',
	],
	template: '<div><slot name="actions" /></div>',
};

const mountPanel = () =>
	mount(TheContactsPanel, {
		global: {
			stubs: {
				ContactPanelEmpty: ContactPanelEmptyStub,
			},
		},
	});

const getTitle = (wrapper: ReturnType<typeof mountPanel>) =>
	wrapper.findComponent(SidebarSectionHeader).props('title');

const openCreateForm = async (wrapper: ReturnType<typeof mountPanel>) => {
	await wrapper
		.findComponent(ContactPanelEmpty)
		.findComponent(WtButton)
		.vm.$emit('click');
};

const selectContact = async (id: string) => {
	useSidebarSelectionStore().selectContact(id);
	await nextTick();
};

const selectUnknownContact = async () => {
	useSidebarSelectionStore().selectUnknownContact();
	await nextTick();
};

describe('the-contacts-panel', () => {
	beforeEach(() => {
		setActivePinia(
			createTestingPinia({
				stubActions: false,
			}),
		);
	});

	it('shows the empty state with the Contacts title when no contact is selected', () => {
		const wrapper = mountPanel();

		expect(wrapper.findComponent(ContactPanelEmpty).exists()).toBe(true);
		expect(wrapper.findComponent(ContactCreateForm).exists()).toBe(false);
		expect(wrapper.findComponent(ContactCardById).exists()).toBe(false);
		expect(getTitle(wrapper)).toBe('objects.contact');
	});

	it('opens the create form with the Add contacts title on CREATE click', async () => {
		const wrapper = mountPanel();

		await openCreateForm(wrapper);

		expect(wrapper.findComponent(ContactCreateForm).exists()).toBe(true);
		expect(wrapper.findComponent(ContactPanelEmpty).exists()).toBe(false);
		expect(getTitle(wrapper)).toBe('ui.sidebar.contact.addContacts');
	});

	it('returns to the empty state when the create form is cancelled', async () => {
		const wrapper = mountPanel();
		await openCreateForm(wrapper);

		await wrapper.findComponent(ContactCreateForm).vm.$emit('cancel');

		expect(wrapper.findComponent(ContactPanelEmpty).exists()).toBe(true);
		expect(wrapper.findComponent(ContactCreateForm).exists()).toBe(false);
		expect(getTitle(wrapper)).toBe('objects.contact');
	});

	it('shows the contact card with the Profile title when a contact is selected', async () => {
		const wrapper = mountPanel();

		await selectContact('1');

		expect(wrapper.findComponent(ContactCardById).props('contactId')).toBe('1');
		expect(wrapper.findComponent(ContactPanelEmpty).exists()).toBe(false);
		expect(getTitle(wrapper)).toBe('ui.sidebar.contact.profile');
	});

	it('lets the agent add phones and emails to the selected contact (WS-171)', async () => {
		const wrapper = mountPanel();

		await selectContact('1');

		expect(
			wrapper.findComponent(ContactCardById).props('canAddCommunication'),
		).toBe(true);
	});

	it('closes the create form when a new contact is selected', async () => {
		const wrapper = mountPanel();
		await openCreateForm(wrapper);

		await selectContact('2');

		expect(wrapper.findComponent(ContactCreateForm).exists()).toBe(false);
		expect(wrapper.findComponent(ContactCardById).props('contactId')).toBe('2');
		expect(getTitle(wrapper)).toBe('ui.sidebar.contact.profile');
	});

	it('shows the unknown contact card when an unknown contact is selected', async () => {
		const wrapper = mountPanel();

		await selectUnknownContact();

		expect(wrapper.findComponent(ContactCardUnknown).exists()).toBe(true);
		expect(wrapper.findComponent(ContactPanelEmpty).exists()).toBe(false);
		expect(wrapper.findComponent(ContactCardById).exists()).toBe(false);
		expect(getTitle(wrapper)).toBe('objects.contact');
	});

	it('closes the create form when an unknown contact is selected', async () => {
		const wrapper = mountPanel();
		await openCreateForm(wrapper);

		await selectUnknownContact();

		expect(wrapper.findComponent(ContactCreateForm).exists()).toBe(false);
		expect(wrapper.findComponent(ContactCardUnknown).exists()).toBe(true);
	});
});
