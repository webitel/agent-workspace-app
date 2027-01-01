<template>
	<div class="transfer-tab-list">
		<wt-tabs
			:current="activeTabConfig"
			:tabs="tabs"
			@change="onTabChange"
		/>

		<wt-search-bar
			full-width
			:value="searchInput"
			@input="searchInput = $event"
			@search="onSearch"
		/>

		<div class="transfer-tab-list__list wt-scrollbar">
			<component
				:is="activeTabConfig.component"
				v-if="activeTabConfig.component"
				v-model:selected-row-id="selectedRowId"
				:search="searchQuery"
			/>
		</div>
	</div>
</template>

<script
	setup
	lang="ts"
>
import { computed, ref } from 'vue';

import type { TransferTab } from '../../../../transfer/enums/TransferTab.enum';
import type { TransferTabConfig } from '../types/CallTransfer.types';

const props = defineProps<{
	tabs: TransferTabConfig[];
}>();

const activeTab = defineModel<TransferTab>('activeTab', {
	required: true,
});

const selectedRowId = defineModel<string | null>('selectedRowId', {
	required: true,
});

/**
 * @author Oleksandr Palonnyi
 * `searchInput` is the text in the field; `searchQuery` is what the list
 * searches by. wt-search-bar emits `search` debounced (and on Enter), so the
 * list is not requested on every typed character. The table store applies the
 * last answer to arrive, not the answer to the last request, so with a request
 * per character a slow answer to "a" could replace the list for "ab". The
 * debounce makes that rare, it does not remove it: the fix belongs in
 * ui-datalist (see docs/adr/0016-transfer-agents-list.md)
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
// KNOWN-ISSUE(KI-49, WS-95): a stale answer can replace a newer list
const searchInput = ref('');
const searchQuery = ref('');

const activeTabConfig = computed(
	() =>
		props.tabs.find(({ value }) => value === activeTab.value) ?? props.tabs[0],
);

/**
 * @author Oleksandr Palonnyi
 * a new search replaces the list the selected row came from, so a row the
 * agent can no longer see must not stay selected as the target of Blind or
 * Consult
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
function onSearch(search: string): void {
	searchQuery.value = search;
	selectedRowId.value = null;
}

/**
 * @author Oleksandr Palonnyi
 * a row and a search belong to one list, so switching tabs drops both
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
function onTabChange(tab: TransferTabConfig): void {
	activeTab.value = tab.value;
	selectedRowId.value = null;
	searchInput.value = '';
	searchQuery.value = '';
}
</script>

<style scoped>
.transfer-tab-list {
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: var(--spacing-xs);
	min-height: 0;
}

.transfer-tab-list__list {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
}
</style>
