<template>
	<wt-display-chip-items
		v-if="groupItems.length"
		class="contact-groups-cell"
		:items="groupItems"
		:chip-color="ChipColor.SECONDARY"
		trigger="hover"
	>
		<template #first-item>
			<span class="contact-groups-cell__value typo-body-2">{{ groupItems[0].name }}</span>
		</template>

		<template #items>
			<div
				v-for="({ id, name }, index) of groupItems"
				:key="id ?? index"
			>
				{{ name }}
			</div>
		</template>
	</wt-display-chip-items>
</template>

<script setup lang="ts">
/**
 * @author Polina Sukhorukova
 * The contacts table's Group column: the contact's first group and a "+N"
 * Counter chip whose tooltip lists every group, the shown one included. Unlike
 * the communication columns the chip opens no menu (AC_20.02.04, AC_20.02.05).
 * The name is typo-body-2 so its 24px line matches the chip's height: the
 * component tops-aligns them, and the table cell's typo-body-1 line is 16px.
 * A long name wraps and the chip stays by its first line
 * [WS-202](https://webitel.atlassian.net/browse/WS-202)
 */
import type { ContactsContactGroup } from '@webitel/api-services/gen/models';
import { WtDisplayChipItems } from '@webitel/ui-sdk/components';
import { ChipColor } from '@webitel/ui-sdk/enums';
import { computed } from 'vue';

const props = defineProps<{
	groups?: ContactsContactGroup[];
}>();

/** a membership whose group has no name has nothing to show, so it does not count */
const groupItems = computed(() =>
	(props.groups ?? [])
		.map(({ group }) => ({
			id: group?.id,
			name: group?.name ?? '',
		}))
		.filter(({ name }) => Boolean(name)),
);
</script>
