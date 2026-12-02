<template>
	<div
		v-if="groupNames.length"
		class="contact-groups-cell"
	>
		<span class="contact-groups-cell__value typo-body-2">{{ groupNames[0] }}</span>

		<wt-tooltip v-if="moreCount">
			<template #activator>
				<wt-chip
					class="contact-groups-cell__more"
					:color="ChipColor.SECONDARY"
				>
					+{{ moreCount }}
				</wt-chip>
			</template>

			<div
				v-for="(name, index) of groupNames"
				:key="index"
			>
				{{ name }}
			</div>
		</wt-tooltip>
	</div>
</template>

<script setup lang="ts">
/**
 * @author Polina Sukhorukova
 * The contacts table's Group column: the contact's first group and a "+N"
 * Counter chip whose tooltip lists every group, the shown one included. Unlike
 * the communication columns the chip opens no menu (AC_20.02.04, AC_20.02.05)
 * [WS-202](https://webitel.atlassian.net/browse/WS-202)
 */
import type { ContactsContactGroup } from '@webitel/api-services/gen/models';
import { WtChip, WtTooltip } from '@webitel/ui-sdk/components';
import { ChipColor } from '@webitel/ui-sdk/enums';
import { computed } from 'vue';

const props = defineProps<{
	groups?: ContactsContactGroup[];
}>();

/** a membership whose group has no name has nothing to show, so it does not count */
const groupNames = computed(() =>
	(props.groups ?? []).map(({ group }) => group?.name ?? '').filter(Boolean),
);

const moreCount = computed(() => Math.max(groupNames.value.length - 1, 0));
</script>

<style scoped>
.contact-groups-cell {
	display: flex;
	align-items: center;
	gap: var(--spacing-xs);
	min-width: 0;
}

.contact-groups-cell__value {
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.contact-groups-cell__more {
	flex-shrink: 0;
}
</style>
