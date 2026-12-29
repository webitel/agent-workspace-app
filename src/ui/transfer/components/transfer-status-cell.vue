<template>
	<div class="transfer-status-cell">
		<wt-badge
			:hidden="!status"
			:color="badgeColor"
		/>
		<!-- KNOWN-ISSUE(KI-51, WS-95): `wt-badge` takes no label -->
		{{ label }}
	</div>
</template>

<script
	setup
	lang="ts"
>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import type { TransferAgentStatus } from '../enums/TransferAgentStatus.enum';
import { TRANSFER_AGENT_BADGE_COLORS } from '../mappings/transferAgentStatusColors';
import { TRANSFER_AGENT_STATUS_LABEL_KEYS } from '../mappings/transferAgentStatusLabelKeys';

const props = defineProps<{
	status?: TransferAgentStatus;
}>();

const { t } = useI18n();

const badgeColor = computed(
	() => props.status && TRANSFER_AGENT_BADGE_COLORS[props.status],
);

const label = computed(() =>
	props.status ? t(TRANSFER_AGENT_STATUS_LABEL_KEYS[props.status]) : '',
);
</script>

<style scoped>
.transfer-status-cell {
	display: flex;
	align-items: center;
	gap: var(--spacing-xs);
}
</style>
