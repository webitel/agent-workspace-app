import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import WebitelUI from '@webitel/ui-sdk';
import { eventBus } from '@webitel/ui-sdk/scripts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

const agent = ref();

vi.mock('../../../../app/api/socket/composables/useWebSocketClient', () => ({
	useWebSocketClient: () => ({
		agent,
		getAgentSession: vi.fn(),
		getClient: vi.fn(),
	}),
}));

import AgentStatusTypeChip from '../agent-status-type-chip.vue';

const mountChip = () =>
	mount(AgentStatusTypeChip, {
		global: {
			plugins: [
				createTestingPinia(),
				[
					WebitelUI,
					{
						eventBus,
					},
				],
			],
		},
	});

describe('agent-status-type-chip', () => {
	beforeEach(() => {
		agent.value = undefined;
	});

	it('shows the activity type of an Online agent, cut to the chip max width', () => {
		agent.value = {
			status: 'online',
			onlineSkill: {
				id: 7,
				name: 'Manual outbound calls',
			},
		};

		const chip = mountChip().find('.agent-status-type-chip');

		expect(chip.text()).toBe('Manual outbound calls');
		expect(chip.classes()).toContain('p-chip--width-constrained');
	});

	it('shows nothing for an Offline agent', () => {
		agent.value = {
			status: 'offline',
		};

		expect(mountChip().find('.agent-status-type-chip').exists()).toBe(false);
	});
});
