<template>
	<div class="chat-source-table-cell">
		<wt-icon
			v-if="icon"
			:icon="icon"
			:size="ComponentSize.SM"
		/>
		<span class="chat-source-table-cell__name">{{ name }}</span>
	</div>
</template>

<script setup lang="ts">
import { ComponentSize } from '@webitel/ui-sdk/enums';
import { computed } from 'vue';
import { ChatChannelIcon } from '../../../../../features/chats/enums/ChatChannelIcon.enum';
import type { ChatChannelType } from '../../../../../features/chats/enums/ChatChannelType.enum';

/**
 * A chat's Source (AC_02.06.07): its channel's logo and the gate's or
 * application's own name. A channel type with no logo shows the name alone.
 */
const props = withDefaults(
	defineProps<{
		type?: ChatChannelType;
		name?: string;
	}>(),
	{
		name: '',
	},
);

const icon = computed(() =>
	props.type ? ChatChannelIcon[props.type] : undefined,
);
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
