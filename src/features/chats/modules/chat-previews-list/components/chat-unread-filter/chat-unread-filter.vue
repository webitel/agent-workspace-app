<template>
    <wt-button
        class="chat-unread-filter"
        :icon="chatActiveStore.onlyUnread ? 'chat--filled' : 'chat'"
        :size="ComponentSize.SM"
        :icon-color="chatActiveStore.onlyUnread ? IconColor.ACTIVE : IconColor.DEFAULT"
        :color="ButtonColor.SECONDARY"
        :variant="ButtonVariant.TEXT"
        :aria-pressed="chatActiveStore.onlyUnread"
        :title="t('ui.chatPreview.onlyUnread')"
        @click="chatPreviewsListStore.toggleOnlyUnread()"
    />
</template>

<script setup lang="ts">
import { WtButton } from '@webitel/ui-sdk/components';
import {
	ButtonColor,
	ButtonVariant,
	ComponentSize,
	IconColor,
} from '@webitel/ui-sdk/enums';
import { useI18n } from 'vue-i18n';

import { useChatActiveStore } from '../../modules/tabs/store/chat-active';
import { useChatPreviewsListStore } from '../../store/chat-previews-list';

const { t } = useI18n();
// the state is the Active tab's; the toggle goes through the list, since on the
// Snoozed tab it also hands the agent over to Active
const chatActiveStore = useChatActiveStore();
const chatPreviewsListStore = useChatPreviewsListStore();
</script>
