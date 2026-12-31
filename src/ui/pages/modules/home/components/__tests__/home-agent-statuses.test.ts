import { mount } from '@vue/test-utils';
import type { EngineAgentStatusStatisticItem } from '@webitel/api-services/gen/models';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@webitel/ui-sdk/components', () => ({
	WtIndicator: {
		template: '<i />',
	},
}));

import HomeAgentStatuses from '../home-agent-statuses.vue';

const readStatuses = (statistics: EngineAgentStatusStatisticItem | null) =>
	mount(HomeAgentStatuses, {
		props: {
			statistics,
		},
	})
		.findAll('li')
		.map((item) => item.findAll(':scope > *').map((part) => part.text()));

describe('home-agent-statuses', () => {
	it('shows the time of each status of the day, hours kept past 24', () => {
		expect(
			readStatuses({
				online: '29752',
				offline: '170',
				pause: '90000',
			}),
		).toEqual([
			[
				'webitelUI.statusSelect.online',
				'vocabulary.duration:',
				'08:15:52',
			],
			[
				'webitelUI.statusSelect.offline',
				'vocabulary.duration:',
				'00:02:50',
			],
			[
				'webitelUI.statusSelect.pause',
				'vocabulary.duration:',
				'25:00:00',
			],
		]);
	});

	it('shows a status the backend left out as zero time', () => {
		expect(
			readStatuses({
				online: '60',
			}),
		).toEqual([
			[
				'webitelUI.statusSelect.online',
				'vocabulary.duration:',
				'00:01:00',
			],
			[
				'webitelUI.statusSelect.offline',
				'vocabulary.duration:',
				'00:00:00',
			],
			[
				'webitelUI.statusSelect.pause',
				'vocabulary.duration:',
				'00:00:00',
			],
		]);
	});
});
