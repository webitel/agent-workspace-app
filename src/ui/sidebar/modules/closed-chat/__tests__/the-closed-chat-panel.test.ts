import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, ref } from 'vue';
import ContactCardById from '../../../components/contact/contact-card-by-id.vue';
import ContactCardUnknown from '../../../components/contact/contact-card-unknown.vue';
import SidebarSectionHeader from '../../../components/sidebar-section-header.vue';
import TheClosedChatPanel from '../the-closed-chat-panel.vue';

const isContactHidden = ref(false);

// the system setting itself is read by the system settings store
vi.mock('../../../components/contact/composables/useIsContactHidden', () => ({
	useIsContactHidden: () => computed(() => isContactHidden.value),
}));

const mountPanel = (contactId?: string) =>
	mount(TheClosedChatPanel, {
		props: {
			contactId,
		},
		global: {
			stubs: {
				ContactCardById: true,
				ContactCardUnknown: true,
			},
		},
	});

const getTitle = (wrapper: ReturnType<typeof mountPanel>) =>
	wrapper.findComponent(SidebarSectionHeader).props('title');

describe('the-closed-chat-panel', () => {
	beforeEach(() => {
		isContactHidden.value = false;
	});

	it("shows the thread's contact with the Profile title", () => {
		const wrapper = mountPanel('contact-7');

		expect(wrapper.findComponent(ContactCardById).props('contactId')).toBe(
			'contact-7',
		);
		expect(wrapper.findComponent(ContactCardUnknown).exists()).toBe(false);
		expect(getTitle(wrapper)).toBe('ui.sidebar.contact.profile');
	});

	it('shows the contact card read-only', () => {
		const wrapper = mountPanel('contact-7');

		expect(
			wrapper
				.findComponent(ContactCardById)
				.attributes('can-add-communication'),
		).toBeUndefined();
	});

	it('shows the unknown contact with the Contacts title for a thread with no contact', () => {
		const wrapper = mountPanel();

		expect(wrapper.findComponent(ContactCardUnknown).exists()).toBe(true);
		expect(wrapper.findComponent(ContactCardById).exists()).toBe(false);
		expect(getTitle(wrapper)).toBe('objects.contact');
	});

	it("shows the unknown contact in place of the thread's contact when contacts are hidden", () => {
		isContactHidden.value = true;
		const wrapper = mountPanel('contact-7');

		expect(wrapper.findComponent(ContactCardUnknown).exists()).toBe(true);
		expect(wrapper.findComponent(ContactCardById).exists()).toBe(false);
		expect(getTitle(wrapper)).toBe('objects.contact');
	});

	it('follows the contact when the window moves to another Closed chat', async () => {
		const wrapper = mountPanel('contact-7');

		await wrapper.setProps({
			contactId: 'contact-8',
		});

		expect(wrapper.findComponent(ContactCardById).props('contactId')).toBe(
			'contact-8',
		);
	});
});
