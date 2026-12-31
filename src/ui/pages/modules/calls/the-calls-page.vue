<template>
	<page-wrapper :tabs="tabs">
		<template #[CallsPageTab.SelfAssigned]="{ tab }">
			<span class="the-calls-page__tab">
				{{ tab.text }}
				<wt-badge
					v-if="selfAssignedCallsCount !== undefined"
					:value="selfAssignedCallsCount"
					:color="BadgeColor.SECONDARY"
					:size="ComponentSize.MD"
				/>
			</span>
		</template>

		<template #[CallsPageTab.Offline]="{ tab }">
			<span class="the-calls-page__tab">
				{{ tab.text }}
				<wt-badge
					v-if="offlineMembersTotal !== undefined"
					:value="offlineMembersTotal"
					:color="BadgeColor.SECONDARY"
					:size="ComponentSize.MD"
				/>
			</span>
		</template>
		<template #actions-panel>
			<calls-page-action-panel
				v-if="currentTab?.store"
				:key="currentTab.value"
				:store="currentTab.store"
				:search-placeholder="searchPlaceholder"
			/>
		</template>
		<template #main>
			<component :is="currentTab?.component" />
		</template>
	</page-wrapper>
</template>

<script setup lang="ts">
import { WtBadge } from '@webitel/ui-sdk/components';
import { BadgeColor, ComponentSize } from '@webitel/ui-sdk/enums';
import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useWebSocketClient } from '../../../../app/api/socket/composables/useWebSocketClient';
import PageWrapper from '../../components/page-wrapper.vue';
import type { PageTab } from '../../types/PageTab.types';
import CallsPageActionPanel from './calls-page-action-panel.vue';
import { CallsPageTab } from './enums/CallsPageTab.enum';
import MissedCallsTable from './modules/missed/missed-calls-table.vue';
import { useMissedCallsDataListStore } from './modules/missed/store/missed-calls';
import { useOfflineMembersTotalRefresh } from './modules/offline/composables/useOfflineMembersTotalRefresh';
import OfflineCallsTable from './modules/offline/offline-calls-table.vue';
import { useOfflineCallsDataListStore } from './modules/offline/store/offline-calls';
import { useOfflineMembersTotalStore } from './modules/offline/store/offline-members-total';
import SelfAssignedCallsTable from './modules/self-assigned/self-assigned-calls-table.vue';
import { useSelfAssignedCallsDataListStore } from './modules/self-assigned/store/self-assigned-calls';

type CallsPageStore =
	| ReturnType<typeof useMissedCallsDataListStore>
	| ReturnType<typeof useSelfAssignedCallsDataListStore>
	| ReturnType<typeof useOfflineCallsDataListStore>;

const { t } = useI18n();
const route = useRoute();
const { agent } = useWebSocketClient();

/**
 * @author Oleksandr Palonnyi
 * Every waiting call the agent's queues hold, whatever the tab's search leaves
 * showing, like the chat list's grey Tab indicator. The SDK keeps it current
 * from the socket. Missed has no indicator (AC_12.06.01).
 * [WS-127](https://webitel.atlassian.net/browse/WS-127) [NWS][FE] US_12.06. Дзвінки. Індикатори у вкладках
 */
const selfAssignedCallsCount = computed(
	() => agent.value?.waitingCallsAllCount,
);

const { offlineMembersTotal } = storeToRefs(useOfflineMembersTotalStore());

/**
 * @author Oleksandr Palonnyi
 * Reading the count as the Offline tab opens relies on `<component :is>`
 * mounting the table again, which re-reads its list. A `keep-alive` around it
 * would leave the list as it was while the count moved on (ADR-0021).
 * [WS-127](https://webitel.atlassian.net/browse/WS-127) [NWS][FE] US_12.06. Дзвінки. Індикатори у вкладках
 */
const isOfflineTabOpen = computed(() => route.name === CallsPageTab.Offline);

useOfflineMembersTotalRefresh(isOfflineTabOpen);

const tabs = computed<PageTab<CallsPageStore>[]>(() => [
	{
		text: t('ui.pages.calls.pageTabs.missed'),
		value: CallsPageTab.Missed,
		pathName: CallsPageTab.Missed,
		component: MissedCallsTable,
		store: useMissedCallsDataListStore(),
	},
	{
		text: t('ui.pages.calls.pageTabs.selfAssigned'),
		value: CallsPageTab.SelfAssigned,
		pathName: CallsPageTab.SelfAssigned,
		component: SelfAssignedCallsTable,
		store: useSelfAssignedCallsDataListStore(),
	},
	{
		text: t('ui.pages.calls.pageTabs.offline'),
		value: CallsPageTab.Offline,
		pathName: CallsPageTab.Offline,
		component: OfflineCallsTable,
		store: useOfflineCallsDataListStore(),
	},
]);

const currentTab = computed(() =>
	tabs.value.find((tab) => tab.pathName === route.name),
);

/**
 * Missed calls are searched by number (BA)
 */
const searchPlaceholder = computed(() =>
	currentTab.value?.value === CallsPageTab.Missed
		? t('ui.pages.calls.searchByNumber')
		: undefined,
);
</script>

<style scoped>
.the-calls-page__tab {
	display: inline-flex;
	align-items: center;
	gap: var(--spacing-2xs);
}
</style>
