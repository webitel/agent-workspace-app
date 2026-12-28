<template>
	<div
		v-if="source"
		class="chat-source-table-cell"
	>
		<wt-icon
			:icon="toChatChannelIcon(source.type)"
			:size="ComponentSize.SM"
		/>
		<!-- KNOWN-ISSUE(KI-76, WS-265): the text for a nameless channel is unconfirmed -->
		<span class="chat-source-table-cell__name">
			{{ source.name || t('objects.chat.chat', 1) }}
		</span>
	</div>
</template>

<script setup lang="ts">
import { ComponentSize } from '@webitel/ui-sdk/enums';
import { useI18n } from 'vue-i18n';

import { toChatChannelIcon } from '../../../../../features/chats/scripts/toChatChannelIcon';
import type { ChatSource } from '../../../../../features/chats/types/ChatSource.types';

/**
 * A chat's Source (AC_02.06.07): its channel's logo and the gate's or
 * application's own name; a generic chat icon for a type with no logo. A
 * channel that came without its name is just "Chat", as in the right panel.
 * Empty for a chat with no channel.
 */
defineProps<{
	source?: ChatSource;
}>();

const { t } = useI18n();
</script>

<style scoped>
.chat-source-table-cell {
	display: flex;
	align-items: center;
	gap: var(--spacing-xs);
	min-width: 0;
}

.wt-icon {
	flex-shrink: 0;
}

.chat-source-table-cell__name {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}
</style>
