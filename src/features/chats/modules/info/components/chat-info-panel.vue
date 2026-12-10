<template>
	<section class="chat-info-panel">
		<communication-info-header
			:icon="icon"
			:color="IconColor.CHAT"
			:title="title"
		>
			<template
				v-if="content.acceptedAt"
				#subtitle
			>
				<!-- the date and the time on lines of their own, as in Figma, so the
				     line never wraps where the panel's width happens to break it -->
				<span class="chat-info-panel__started">
					<span>{{ t('ui.reusable.started') }}: {{ startedDate }}</span>
					<span>{{ startedTime }}</span>
				</span>
			</template>
			<template
				v-if="content.acceptedAt"
				#aside
			>
				<span class="chat-info-panel__timer ws-typo-heading-6">
					{{ duration }}
				</span>
			</template>
		</communication-info-header>
		<wt-divider />
		<communication-info-fields :fields="fields" />
	</section>
</template>

<script setup lang="ts">
import { WtDivider } from '@webitel/ui-sdk/components';
import { FormatDateMode, IconColor } from '@webitel/ui-sdk/enums';
import { convertDuration } from '@webitel/ui-sdk/scripts';
import { formatDate } from '@webitel/ui-sdk/utils';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { useElapsedSec } from '../../../../../ui/composables/useElapsedSec';
import CommunicationInfoFields from '../../../../../ui/sidebar/components/communication-info/communication-info-fields.vue';
import CommunicationInfoHeader from '../../../../../ui/sidebar/components/communication-info/communication-info-header.vue';
import type { CommunicationInfoField } from '../../../../../ui/sidebar/components/communication-info/types/CommunicationInfoField.types';
import { ChatChannelBrand } from '../../../enums/ChatChannelBrand.enum';
import { ChatChannelIcon } from '../../../enums/ChatChannelIcon.enum';
import type { ChatInfoPanelContent } from '../types/ChatInfoPanelContent.types';

const props = defineProps<{
	content: ChatInfoPanelContent;
}>();

const { t } = useI18n();

// a channel of no known type is still a chat
const icon = computed(
	() =>
		(props.content.channelType && ChatChannelIcon[props.content.channelType]) ||
		'chat',
);

// "WhatsApp Chat"; a widget, a portal or a custom gateway is just "Chat"
const title = computed(() => {
	const chat = t('objects.chat.chat', 1);
	const brand =
		props.content.channelType && ChatChannelBrand[props.content.channelType];
	return brand ? `${brand} ${chat}` : chat;
});

// The chat starts for the agent when they accept it: an offer has no start yet.
const startedDate = computed(() =>
	formatDate(props.content.acceptedAt, FormatDateMode.DATE),
);
const startedTime = computed(() =>
	formatDate(props.content.acceptedAt, FormatDateMode.TIME_SEC),
);

// From the same moment, and on through post-processing, as cc-workspaces
// counted it. Same format as the call's timer.
const elapsedSec = useElapsedSec(() => props.content.acceptedAt);
const duration = computed(() => convertDuration(elapsedSec.value));

const fields = computed<CommunicationInfoField[]>(() => [
	{
		key: 'channel',
		label: t('vocabulary.channel', 1),
		value: props.content.channel,
	},
	{
		key: 'from',
		label: t('reusable.from'),
		value: props.content.from,
	},
	{
		key: 'queue',
		label: t('objects.queue.queue', 1),
		value: props.content.queueName,
	},
]);
</script>

<style scoped>
.chat-info-panel {
	display: flex;
	flex-direction: column;
	gap: var(--spacing-xs);
}

.chat-info-panel__started {
	display: flex;
	flex-direction: column;
}
</style>
