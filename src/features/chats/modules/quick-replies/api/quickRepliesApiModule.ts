import { QuickRepliesAPI } from '@webitel/api-services/api';
import type { EngineQuickReply } from '@webitel/api-services/gen/models';

export const QUICK_REPLIES_PAGE_SIZE = 20;

/**
 * One page of the quick replies this agent may use, in the order the backend
 * ranks them for the agent (cc-workspaces sent the same). A failed read is
 * already announced to the agent by `QuickRepliesAPI` and rejects.
 */
async function getList({
	page,
	search,
}: {
	page: number;
	search: string;
}): Promise<{
	items: EngineQuickReply[];
	next: boolean;
}> {
	const { items, next } = await QuickRepliesAPI.getList({
		page,
		size: QUICK_REPLIES_PAGE_SIZE,
		search,
		sort: '+agent_priority',
		restrictToAgent: true,
	});
	return {
		items: items ?? [],
		next: Boolean(next),
	};
}

export const quickRepliesApiModule = {
	getList,
};
