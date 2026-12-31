import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { HotkeyAction } from '../../../ui/hotkeys/enums/HotkeyAction.enum';
import TheAgentWorkspace from '../the-agent-workspace.vue';

const onNavSelect = vi.fn();
const useHotkey = vi.fn();

vi.mock('@webitel/ui-sdk/components', () => ({
	WtPage: {
		template: '<div class="wt-page"><slot /></div>',
	},
	WtLayout: {
		template: '<section class="wt-layout"><slot /></section>',
	},
}));
vi.mock('../../../ui/nav/composables/useWorkspaceNavRail', () => ({
	useWorkspaceNavRail: () => ({
		navRail: {},
		onNavSelect,
	}),
}));
vi.mock('../../../ui/notifications/composables/useSocketNotifications', () => ({
	useSocketNotifications: () => ({
		subscribeToWebSocketEvents: () => {},
	}),
}));
vi.mock('../../../ui/hotkeys/composables/useHotkey', () => ({
	useHotkey: (...args: unknown[]) => useHotkey(...args),
}));
vi.mock('../../../ui/header/components/the-workspace-header.vue', () => ({
	default: {
		render: () => null,
	},
}));
vi.mock(
	'../../../ui/notifications/components/the-notifications-layer.vue',
	() => ({
		default: {
			render: () => null,
		},
	}),
);
vi.mock('../../../ui/sidebar/components/the-workspace-sidebar.vue', () => ({
	default: {
		template: '<aside class="sidebar-stub" />',
	},
}));
vi.mock('../../../ui/task-dock/components/the-task-dock-panel.vue', () => ({
	default: {
		template: '<div class="task-dock-stub" />',
	},
}));

const mountWorkspace = () =>
	mount(TheAgentWorkspace, {
		global: {
			stubs: {
				'router-view': {
					props: [
						'name',
					],
					template:
						'<div class="router-view-stub" :data-name="name ?? \'default\'" />',
				},
			},
		},
	});

describe('TheAgentWorkspace', () => {
	it('selects the numpad item of the nav rail on Alt+N', () => {
		mountWorkspace();
		const [action, handler, options] = useHotkey.mock.calls[0];

		handler();

		expect(action).toBe(HotkeyAction.ToggleNumpad);
		expect(options).toBeUndefined();
		expect(onNavSelect).toHaveBeenCalledWith({
			id: 'numpad',
		});
	});

	it('renders the call dock inside the layout, after the routed page', () => {
		const layout = mountWorkspace().get('.wt-layout');

		const layoutChildren = Array.from(layout.element.children).map(
			(child) => child.classList[0],
		);
		expect(layoutChildren).toEqual([
			'router-view-stub',
			'task-dock-stub',
		]);
		expect(layout.get('.router-view-stub').attributes('data-name')).toBe(
			'default',
		);
	});

	it('puts the aside view before the layout and the sidebar after it', () => {
		const page = mountWorkspace().get('.wt-page');

		const pageChildren = Array.from(page.element.children).map((child) =>
			child.classList.contains('router-view-stub')
				? `router-view:${child.getAttribute('data-name')}`
				: child.classList[0],
		);
		expect(pageChildren).toEqual([
			'router-view:aside',
			'wt-layout',
			'sidebar-stub',
		]);
	});
});
