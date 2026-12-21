import { mount } from '@vue/test-utils';
import { ComponentSize } from '@webitel/ui-sdk/enums';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { appearance } = vi.hoisted(() => ({
	appearance: {
		darkMode: false,
	},
}));

vi.mock('../../../../../features/appearance/store/appearanceStore', () => ({
	useAppearanceStore: () => appearance,
}));

import emptyContactDark from '../../../../../app/assets/ws-empty-contact-dark.svg';
import emptyContactLight from '../../../../../app/assets/ws-empty-contact-light.svg';
import EmptyStateBlock from '../../../../components/empty-state-block/empty-state-block.vue';
import ContactPanelEmpty from '../contact-panel-empty.vue';

const DEFAULT_PROPS = {
	title: 'Select a contact',
	text: 'Choose a record',
};

const mountPanel = (
	slots: Record<string, string> = {},
	props: Record<string, unknown> = DEFAULT_PROPS,
) =>
	mount(ContactPanelEmpty, {
		props,
		slots,
		global: {
			stubs: {
				WtImage: true,
			},
		},
	});

describe('contact-panel-empty', () => {
	beforeEach(() => {
		appearance.darkMode = false;
	});

	it('shows the light empty contact image in the light theme', () => {
		const block = mountPanel().findComponent(EmptyStateBlock);

		expect(block.props('image')).toBe(emptyContactLight);
	});

	it('shows the dark empty contact image in the dark theme', () => {
		appearance.darkMode = true;

		const block = mountPanel().findComponent(EmptyStateBlock);

		expect(block.props('image')).toBe(emptyContactDark);
	});

	it('shows a given image instead of the empty contact one', () => {
		appearance.darkMode = true;

		const block = mountPanel(
			{},
			{
				...DEFAULT_PROPS,
				image: 'no-results.svg',
			},
		).findComponent(EmptyStateBlock);

		expect(block.props('image')).toBe('no-results.svg');
	});

	it('passes the texts through to the empty state block', () => {
		const block = mountPanel().findComponent(EmptyStateBlock);

		expect(block.props('title')).toBe('Select a contact');
		expect(block.props('text')).toBe('Choose a record');
	});

	it('mounts without a title and a text', () => {
		const block = mountPanel({}, {}).findComponent(EmptyStateBlock);

		expect(block.props('title')).toBeUndefined();
		expect(block.props('text')).toBeUndefined();
	});

	it('gives the image the xs size by default', () => {
		const block = mountPanel().findComponent(EmptyStateBlock);

		expect(block.props('imageSize')).toBe(ComponentSize.XS);
	});

	it('passes a given image size through to the empty state block', () => {
		const block = mountPanel(
			{},
			{
				...DEFAULT_PROPS,
				imageSize: ComponentSize.XXS,
			},
		).findComponent(EmptyStateBlock);

		expect(block.props('imageSize')).toBe(ComponentSize.XXS);
	});

	/**
	 * Forwarding an empty #actions template would still count as a passed slot
	 * and leave an empty, padded actions block - the slot is forwarded only
	 * when it is actually given.
	 */
	it('renders no actions block without the actions slot', () => {
		const wrapper = mountPanel();

		expect(wrapper.find('.empty-state-block__actions').exists()).toBe(false);
	});

	it('forwards the actions slot to the empty state block', () => {
		const wrapper = mountPanel({
			actions: '<button>Create</button>',
		});

		expect(wrapper.find('.empty-state-block__actions button').text()).toBe(
			'Create',
		);
	});
});
