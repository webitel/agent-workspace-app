import { createPinia, setActivePinia, storeToRefs } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

vi.mock('../../api/closedChatsApiModule', () => ({
	closedChatsApiModule: {
		getList: vi.fn().mockResolvedValue({
			items: [],
			next: false,
		}),
	},
}));

import { useClosedChatsDataListStore } from '../closed-chats';

describe('closed chats table store', () => {
	beforeEach(() => {
		localStorage.clear();
		const pinia = createPinia();
		createApp({})
			.use(pinia)
			.use(
				createRouter({
					history: createMemoryHistory(),
					routes: [
						{
							path: '/',
							component: {},
						},
					],
				}),
			);
		setActivePinia(pinia);
	});

	// the order is saved by the columns' fields: renaming one drops its column
	it('keeps every column for an agent with a saved column order', async () => {
		localStorage.setItem(
			'ui/chats/closed/datalist/headers/fields',
			'ended_at,started_at,name,channel_name,queue_name,username,message,duration',
		);
		const store = useClosedChatsDataListStore();

		await store.initialize();

		const { shownHeaders } = storeToRefs(store);
		expect(shownHeaders.value.map(({ value }) => value)).toEqual([
			'endedAt',
			'startedAt',
			'name',
			'source',
			'queue',
			'username',
			'message',
			'duration',
		]);
	});
});
