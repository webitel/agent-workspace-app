import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { HotkeyAction } from '../../../ui/hotkeys/enums/HotkeyAction.enum';
import TheAgentWorkspace from '../the-agent-workspace.vue';

const onNavSelect = vi.fn();
const useHotkey = vi.fn();

vi.mock('@webitel/ui-sdk/components', () => ({
	WtPage: {
		render: () => null,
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
		render: () => null,
	},
}));
vi.mock('../../../ui/task-dock/components/the-task-dock-panel.vue', () => ({
	default: {
		render: () => null,
	},
}));

describe('TheAgentWorkspace', () => {
	it('selects the numpad item of the nav rail on Alt+N', () => {
		mount(TheAgentWorkspace);
		const [action, handler, options] = useHotkey.mock.calls[0];

		handler();

		expect(action).toBe(HotkeyAction.ToggleNumpad);
		expect(options).toBeUndefined();
		expect(onNavSelect).toHaveBeenCalledWith({
			id: 'numpad',
		});
	});
});
