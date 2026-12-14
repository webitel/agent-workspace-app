<template>
	<table-action-panel>
		<dynamic-filter-search
			collapsible
			:filters-manager="filtersManager"
			:is-filters-restoring="isFiltersRestoring"
			@filter:add="addFilter"
			@filter:update="updateFilter"
			@filter:delete="deleteFilter"
		/>
	</table-action-panel>
</template>

<script setup lang="ts">
import { DynamicFilterSearchComponent as DynamicFilterSearch } from '@webitel/ui-datalist/filters';
import { storeToRefs } from 'pinia';
import TableActionPanel from '../../components/table-action-panel.vue';
import type { useActiveChatsDataListStore } from './modules/active/store/active-chats';
import type { useClosedChatsDataListStore } from './modules/closed/store/closed-chats';

const props = defineProps<{
	store:
		| ReturnType<typeof useActiveChatsDataListStore>
		| ReturnType<typeof useClosedChatsDataListStore>;
}>();

const { filtersManager, isFiltersRestoring } = storeToRefs(props.store);
const { addFilter, updateFilter, deleteFilter } = props.store;
</script>
