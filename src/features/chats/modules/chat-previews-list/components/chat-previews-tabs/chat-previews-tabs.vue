<template>
	<wt-tabs
		class="chat-previews-tabs"
		:tabs="tabs"
		:current="currentTab"
		@change="chatPreviewsListStore.setTab($event.value)"
	>
		<template #[ChatPreviewsListTab.Active]="{ tab }">
			<span class="chat-previews-tabs__tab">
				{{ tab.text }}
				<wt-badge
					:value="chatPreviewsListStore.activeCount"
					:color="BadgeColor.SECONDARY"
					:size="ComponentSize.MD"
				/>
				<wt-badge
					v-if="chatPreviewsListStore.unreadCount > 0"
					:value="chatPreviewsListStore.unreadCount"
					:color="BadgeColor.SUCCESS"
					:size="ComponentSize.MD"
				/>
			</span>
		</template>
		<template #[ChatPreviewsListTab.Snoozed]="{ tab }">
			<span class="chat-previews-tabs__tab">
				{{ tab.text }}
				<wt-badge
					:value="chatPreviewsListStore.snoozedCount"
					:color="BadgeColor.SECONDARY"
					:size="ComponentSize.MD"
				/>
			</span>
		</template>
	</wt-tabs>
</template>

<script
	setup
	lang="ts"
>
import { WtBadge, WtTabs } from '@webitel/ui-sdk/components';
import { BadgeColor, ComponentSize } from '@webitel/ui-sdk/enums';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { ChatPreviewsListTab } from '../../enums/ChatPreviewsListTab.enum';
import { useChatPreviewsListStore } from '../../store/chat-previews-list';

const { t } = useI18n();
const chatPreviewsListStore = useChatPreviewsListStore();

const tabs = computed(() => [
	{
		value: ChatPreviewsListTab.Active,
		text: t('ui.chatList.tabs.active'),
	},
	{
		value: ChatPreviewsListTab.Snoozed,
		text: t('ui.chatList.tabs.snoozed'),
	},
]);

const currentTab = computed(() =>
	tabs.value.find((tab) => tab.value === chatPreviewsListStore.currentTab),
);
</script>

<style scoped>
.chat-previews-tabs {
	--tab-gap: var(--wt-ws-chat-queue-pannel-sizes-control-panel-gap);
}

.chat-previews-tabs__tab {
	display: inline-flex;
	align-items: center;
	gap: var(--spacing-2xs);
}
</style>
