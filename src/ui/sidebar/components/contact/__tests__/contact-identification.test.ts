import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

vi.mock('@webitel/ui-sdk/components', () => ({
	WtButton: {
		name: 'WtButton',
		props: [
			'color',
		],
		emits: [
			'click',
		],
		template: '<button @click="$emit(\'click\')"><slot /></button>',
	},
}));

vi.mock('../../../../../app/composables/useThemedImage', async () => {
	const { computed } = await import('vue');
	return {
		useThemedImage: ({ light }: { light: string }) => computed(() => light),
	};
});

import { ContactsSearchMode } from '@webitel/api-services/api';
import type { WebitelContactsContact } from '@webitel/api-services/gen/models';
import { ComponentSize } from '@webitel/ui-sdk/enums';
import emptyFiltersLight from '@webitel/ui-sdk/src/modules/TableComponentModule/_internals/assets/empty-filters-light.svg';
import ContactCard from '../contact-card.vue';
import ContactCardUnknown from '../contact-card-unknown.vue';
import ContactIdentification from '../contact-identification.vue';
import ContactPanelEmpty from '../contact-panel-empty.vue';
import ContactSearch from '../contact-search.vue';
import FoundContactsNavigator from '../found-contacts-navigator.vue';

const buildContact = (id: string): WebitelContactsContact => ({
	id,
	name: {
		commonName: `Contact ${id}`,
	},
});

const buildContacts = (...ids: string[]) => ids.map(buildContact);

const WtLoaderStub = {
	name: 'WtLoader',
	template: '<div class="wt-loader-stub" />',
};

type BlockProps = {
	contacts: WebitelContactsContact[];
	isLoading?: boolean;
	isLinkedContactUnavailable?: boolean;
	canSelect?: boolean;
	canSearch?: boolean;
	canAddCommunication?: boolean;
	isSearchActive?: boolean;
	canSelectLoneContact?: boolean;
};

const mountBlock = (props: BlockProps, slots: Record<string, string> = {}) =>
	mount(ContactIdentification, {
		props,
		slots,
		global: {
			stubs: {
				WtLoader: WtLoaderStub,
				ContactCard: true,
				ContactPanelEmpty: true,
				ContactCardUnknown: true,
				ContactSearch: true,
				FoundContactsNavigator: true,
			},
		},
	});

const findCard = (wrapper: ReturnType<typeof mountBlock>) =>
	wrapper.findComponent(ContactCard);

const findSwitcher = (wrapper: ReturnType<typeof mountBlock>) =>
	wrapper.findComponent(FoundContactsNavigator);

const findSelectButton = (wrapper: ReturnType<typeof mountBlock>) =>
	wrapper.findComponent({
		name: 'WtButton',
	});

const severalFound = (overrides: Partial<BlockProps> = {}) =>
	mountBlock({
		contacts: buildContacts('101', '102', '103'),
		...overrides,
	});

describe('contact-identification', () => {
	it('shows the loader while identifying, whatever is already found', () => {
		const wrapper = mountBlock({
			contacts: buildContacts('101'),
			isLoading: true,
		});

		expect(wrapper.findComponent(WtLoaderStub).exists()).toBe(true);
		expect(findCard(wrapper).exists()).toBe(false);
	});

	it('shows the unknown contact when no contact matches', () => {
		const wrapper = mountBlock({
			contacts: buildContacts(),
		});

		expect(wrapper.findComponent(ContactCardUnknown).exists()).toBe(true);
		expect(wrapper.findComponent(ContactPanelEmpty).exists()).toBe(false);
	});

	it('shows neither a card nor the unknown contact for a linked contact that failed to load, keeping the search and the parent actions (WS-186)', () => {
		const wrapper = mountBlock(
			{
				contacts: buildContacts(),
				isLinkedContactUnavailable: true,
				canSelect: true,
				canSearch: true,
			},
			{
				actions: '<button class="parent-action" />',
			},
		);

		expect(wrapper.findComponent(ContactCardUnknown).exists()).toBe(false);
		expect(wrapper.findComponent(ContactPanelEmpty).exists()).toBe(false);
		expect(findCard(wrapper).exists()).toBe(false);
		expect(findSwitcher(wrapper).exists()).toBe(false);
		expect(findSelectButton(wrapper).exists()).toBe(false);
		expect(wrapper.findComponent(ContactSearch).exists()).toBe(true);
		expect(wrapper.find('.parent-action').exists()).toBe(true);
	});

	it('shows the loader over an unavailable linked contact while identifying', () => {
		const wrapper = mountBlock({
			contacts: buildContacts(),
			isLoading: true,
			isLinkedContactUnavailable: true,
		});

		expect(wrapper.findComponent(WtLoaderStub).exists()).toBe(true);
	});

	describe('search', () => {
		it('shows the search only when the agent can search', async () => {
			const wrapper = mountBlock({
				contacts: buildContacts(),
			});

			expect(wrapper.findComponent(ContactSearch).exists()).toBe(false);

			await wrapper.setProps({
				canSearch: true,
			});

			expect(wrapper.findComponent(ContactSearch).exists()).toBe(true);
		});

		it('passes the search up', () => {
			const wrapper = mountBlock({
				contacts: buildContacts(),
				canSearch: true,
			});
			const request = {
				query: 'sarah',
				searchMode: ContactsSearchMode.DESTINATION,
			};

			wrapper.findComponent(ContactSearch).vm.$emit('search', request);

			expect(wrapper.emitted('search')).toEqual([
				[
					request,
				],
			]);
		});

		it('clears the typed query once the search ends', async () => {
			const wrapper = mountBlock({
				contacts: buildContacts(),
				canSearch: true,
				isSearchActive: true,
			});
			wrapper.findComponent(ContactSearch).vm.$emit('update:query', 'sarah');
			await nextTick();
			expect(wrapper.findComponent(ContactSearch).props('query')).toBe('sarah');

			await wrapper.setProps({
				isSearchActive: false,
			});

			expect(wrapper.findComponent(ContactSearch).props('query')).toBe('');
		});

		it('shows "no results" instead of the unknown contact when a search found nothing', () => {
			const wrapper = mountBlock({
				contacts: buildContacts(),
				canSearch: true,
				isSearchActive: true,
			});

			const empty = wrapper.findComponent(ContactPanelEmpty);
			expect(empty.props('text')).toBe('ui.sidebar.contact.search.noResults');
			expect(empty.props('image')).toBe(emptyFiltersLight);
			expect(wrapper.findComponent(ContactCardUnknown).exists()).toBe(false);
		});

		it('shows "no results" as a small empty state, as its text rather than a title (WS-182)', () => {
			const wrapper = mountBlock({
				contacts: buildContacts(),
				canSearch: true,
				isSearchActive: true,
			});

			const empty = wrapper.findComponent(ContactPanelEmpty);
			expect(empty.props('imageSize')).toBe(ComponentSize.XXS);
			expect(empty.props('title')).toBeUndefined();
		});

		it('shows what a search found like any other result', () => {
			const wrapper = mountBlock({
				contacts: buildContacts('101', '102'),
				canSearch: true,
				isSearchActive: true,
			});

			expect(findCard(wrapper).props('contact').id).toBe('101');
			expect(findSwitcher(wrapper).props('count')).toBe(2);
		});

		it('offers select for a single match of a search, without linking it', async () => {
			const wrapper = mountBlock({
				contacts: buildContacts('101'),
				canSelect: true,
				canSearch: true,
				isSearchActive: true,
			});

			expect(findSwitcher(wrapper).exists()).toBe(false);
			expect(findSelectButton(wrapper).text()).toBe('ui.reusable.select');

			await findSelectButton(wrapper).trigger('click');

			expect(wrapper.emitted('select')).toEqual([
				[
					buildContact('101'),
				],
			]);
		});

		it('offers no select for a single search match without canSelect', () => {
			const wrapper = mountBlock({
				contacts: buildContacts('101'),
				canSearch: true,
				isSearchActive: true,
			});

			expect(findSelectButton(wrapper).exists()).toBe(false);
		});

		it('has no Cancel after a search: the parent actions are the only button (WS-182)', () => {
			const wrapper = mountBlock(
				{
					contacts: buildContacts(),
					canSelect: true,
					canSearch: true,
					isSearchActive: true,
				},
				{
					actions: '<button class="parent-action" />',
				},
			);

			const buttons = wrapper
				.find('.contact-identification__actions')
				.findAll('button');
			expect(buttons).toHaveLength(1);
			expect(buttons[0].classes()).toContain('parent-action');
		});
	});

	it('shows the card of the only match, without the switcher', () => {
		const wrapper = mountBlock({
			contacts: buildContacts('101'),
			canSelect: true,
		});

		expect(findCard(wrapper).props('contact').id).toBe('101');
		expect(findSwitcher(wrapper).exists()).toBe(false);
		expect(findSelectButton(wrapper).exists()).toBe(false);
	});

	it('offers select for the only match when the parent allows it for a lone contact', async () => {
		const wrapper = mountBlock({
			contacts: buildContacts('101'),
			canSelect: true,
			canSelectLoneContact: true,
		});

		await findSelectButton(wrapper).trigger('click');

		expect(wrapper.emitted('select')).toEqual([
			[
				expect.objectContaining({
					id: '101',
				}),
			],
		]);
	});

	it('offers no select for a lone contact without canSelect', () => {
		const wrapper = mountBlock({
			contacts: buildContacts('101'),
			canSelectLoneContact: true,
		});

		expect(findSelectButton(wrapper).exists()).toBe(false);
	});

	it.each([
		true,
		false,
	])('passes canAddCommunication=%s to the card of the only match (WS-195)', (canAddCommunication) => {
		const wrapper = mountBlock({
			contacts: buildContacts('101'),
			canAddCommunication,
		});

		expect(findCard(wrapper).props('canAddCommunication')).toBe(
			canAddCommunication,
		);
	});

	it.each([
		true,
		false,
	])('passes canAddCommunication=%s to the card of one of several matches (WS-195)', (canAddCommunication) => {
		const wrapper = severalFound({
			canAddCommunication,
		});

		expect(findCard(wrapper).props('canAddCommunication')).toBe(
			canAddCommunication,
		);
	});

	it('passes up the id of the only contact when the card changed it (WS-186)', () => {
		const wrapper = mountBlock({
			contacts: buildContacts('101'),
		});

		findCard(wrapper).vm.$emit('changed');

		expect(wrapper.emitted('changed')).toEqual([
			[
				'101',
			],
		]);
	});

	it('hides the parent actions while identifying', () => {
		const wrapper = mountBlock(
			{
				contacts: buildContacts(),
				isLoading: true,
			},
			{
				actions: '<button class="parent-action" />',
			},
		);

		expect(wrapper.find('.parent-action').exists()).toBe(false);
	});

	it('shows the parent actions in every result', async () => {
		const wrapper = mountBlock(
			{
				contacts: buildContacts(),
				isLoading: true,
			},
			{
				actions: '<button class="parent-action" />',
			},
		);

		for (const contacts of [
			buildContacts(),
			buildContacts('101'),
			buildContacts('101', '102'),
		]) {
			await wrapper.setProps({
				contacts,
				isLoading: false,
			});
			expect(wrapper.find('.parent-action').exists()).toBe(true);
		}
	});

	describe('scrolling (WS-249)', () => {
		const findScroller = (wrapper: ReturnType<typeof mountBlock>) =>
			wrapper.find('.contact-identification__card');

		it.each([
			[
				'the only contact',
				buildContacts('101'),
			],
			[
				'one of several contacts',
				buildContacts('101', '102'),
			],
		])('scrolls the card of %s only: the search, the switcher and the buttons stay in place', (_, contacts) => {
			const wrapper = mountBlock(
				{
					contacts,
					canSearch: true,
					canSelect: true,
				},
				{
					actions: '<button class="parent-action" />',
				},
			);

			const scroller = findScroller(wrapper);
			expect(scroller.findComponent(ContactCard).exists()).toBe(true);
			expect(scroller.findComponent(ContactSearch).exists()).toBe(false);
			expect(scroller.findComponent(FoundContactsNavigator).exists()).toBe(
				false,
			);
			expect(scroller.find('button').exists()).toBe(false);
			expect(wrapper.find('.parent-action').exists()).toBe(true);
		});

		it('shows the next contact from its top', async () => {
			const wrapper = severalFound();
			findScroller(wrapper).element.scrollTop = 120;

			findSwitcher(wrapper).vm.$emit('next');
			await nextTick();

			expect(findScroller(wrapper).element.scrollTop).toBe(0);
		});

		it('keeps the scroll position when the shown contact is reloaded in place', async () => {
			const wrapper = severalFound();
			findScroller(wrapper).element.scrollTop = 120;

			await wrapper.setProps({
				contacts: buildContacts('101', '102', '103'),
			});

			expect(findScroller(wrapper).element.scrollTop).toBe(120);
		});
	});

	describe('several matches', () => {
		it('shows the first contact by default', () => {
			const wrapper = severalFound();

			expect(findCard(wrapper).props('contact').id).toBe('101');
			expect(findSwitcher(wrapper).props()).toEqual({
				position: 1,
				count: 3,
			});
		});

		it('switches the shown contact forward and back', async () => {
			const wrapper = severalFound();

			findSwitcher(wrapper).vm.$emit('next');
			await nextTick();
			findSwitcher(wrapper).vm.$emit('next');
			await nextTick();

			expect(findCard(wrapper).props('contact').id).toBe('103');
			expect(findSwitcher(wrapper).props('position')).toBe(3);

			findSwitcher(wrapper).vm.$emit('prev');
			await nextTick();

			expect(findCard(wrapper).props('contact').id).toBe('102');
			expect(findSwitcher(wrapper).props('position')).toBe(2);
		});

		it('shows the found contact itself in the same card, with nothing to load (WS-186)', async () => {
			const contacts = buildContacts('101', '102');
			const wrapper = mountBlock({
				contacts,
			});
			const card = findCard(wrapper).vm;

			findSwitcher(wrapper).vm.$emit('next');
			await nextTick();

			expect(findCard(wrapper).vm).toBe(card);
			expect(findCard(wrapper).props('contact')).toEqual(contacts[1]);
		});

		it('starts from the first contact of a new result', async () => {
			const wrapper = severalFound();
			findSwitcher(wrapper).vm.$emit('next');
			await nextTick();

			await wrapper.setProps({
				contacts: buildContacts('201', '202'),
			});

			expect(findCard(wrapper).props('contact').id).toBe('201');
			expect(findSwitcher(wrapper).props()).toEqual({
				position: 1,
				count: 2,
			});
		});

		it('keeps the shown contact when it is reloaded in place (WS-186)', async () => {
			const wrapper = severalFound();
			findSwitcher(wrapper).vm.$emit('next');
			await nextTick();

			const fresh = {
				...buildContact('102'),
				about: 'reloaded',
			};
			await wrapper.setProps({
				contacts: [
					buildContact('101'),
					fresh,
					buildContact('103'),
				],
			});

			expect(findSwitcher(wrapper).props('position')).toBe(2);
			expect(findCard(wrapper).props('contact')).toEqual(fresh);
		});

		it('passes up the id of the shown contact the card changed (WS-186)', async () => {
			const wrapper = severalFound();
			findSwitcher(wrapper).vm.$emit('next');
			await nextTick();

			findCard(wrapper).vm.$emit('changed');

			expect(wrapper.emitted('changed')).toEqual([
				[
					'102',
				],
			]);
		});

		it('emits select with the shown contact', async () => {
			const wrapper = severalFound({
				canSelect: true,
			});
			findSwitcher(wrapper).vm.$emit('next');
			await nextTick();

			await findSelectButton(wrapper).trigger('click');

			expect(findSelectButton(wrapper).text()).toBe('ui.reusable.select');
			expect(wrapper.emitted('select')).toEqual([
				[
					buildContact('102'),
				],
			]);
		});

		it('puts select after the parent actions, in one row', () => {
			const wrapper = mountBlock(
				{
					contacts: buildContacts('101', '102'),
					canSelect: true,
				},
				{
					actions: '<button class="parent-action" />',
				},
			);

			const row = wrapper.find('.contact-identification__actions');
			const buttons = row.findAll('button');
			expect(buttons).toHaveLength(2);
			expect(buttons[0].classes()).toContain('parent-action');
			expect(buttons[1].text()).toBe('ui.reusable.select');
		});

		it('offers no select without canSelect', () => {
			const wrapper = severalFound();

			expect(findSelectButton(wrapper).exists()).toBe(false);
		});
	});
});
