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

	it.each([
		{
			agentStatus: 'online',
			session: {
				onlineSkill: {
					id: 7,
					name: 'Manual outbound calls',
				},
			},
			text: 'Manual outbound calls',
			color: 'success',
		},
		{
			agentStatus: 'pause',
			session: {
				statusPayload: 'Lunch',
			},
			text: 'Lunch',
			color: 'warning',
		},
		{
			agentStatus: 'break_out',
			session: {},
			// the test i18n echoes keys back
			text: 'objects.agent.status.breakOut',
			color: 'error',
		},
	])('shows "$text" in $color for a $agentStatus agent', ({
		agentStatus,
		session,
		text,
		color,
	}) => {
		agent.value = {
			status: agentStatus,
			...session,
		};

		const chip = mountChip().find('.agent-status-type-chip');

		expect(chip.text()).toBe(text);
		expect(chip.classes()).toContain(`p-chip-${color}`);
	});

	it('cuts a long status type to the chip max width', () => {
		agent.value = {
			status: 'online',
			onlineSkill: {
				id: 7,
				name: 'Manual outbound calls',
			},
		};

		expect(mountChip().find('.agent-status-type-chip').classes()).toContain(
			'p-chip--width-constrained',
		);
	});

	it.each([
		{
			case: 'an Offline agent, even with a leftover type',
			session: {
				status: 'offline',
				onlineSkill: {
					id: 7,
					name: 'Manual outbound calls',
				},
				statusPayload: 'Lunch',
			},
		},
		{
			case: 'an Online agent without an activity type',
			session: {
				status: 'online',
			},
		},
		{
			case: 'a Pause without a cause',
			session: {
				status: 'pause',
				statusPayload: null,
			},
		},
		{
			case: 'an agent whose session is not there yet',
			session: undefined,
		},
	])('shows nothing for $case', ({ session }) => {
		agent.value = session;

		expect(mountChip().find('.agent-status-type-chip').exists()).toBe(false);
	});
});
