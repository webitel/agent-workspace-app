<template>
	<wt-popup
		:size="ComponentSize.MD"
		:height="ComponentSize.LG"
		overflow
		@close="emit('close')"
	>
		<template #title>
			{{ t('ui.pages.chats.topBar.transfer') }}
		</template>

		<template #main>
			<div class="chat-transfer-popup__main">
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

				<div class="chat-transfer-popup__list wt-scrollbar">
					<component
						:is="activeTabConfig.component"
						v-model:selected-row-id="selectedRowId"
						:search="searchQuery"
					/>
				</div>
			</div>
		</template>

		<template #actions>
			<wt-button
				:color="ButtonColor.TRANSFER"
				:disabled="!canTransfer"
				:loading="isSubmitting"
				@click="transfer"
			>
				{{ t('ui.pages.chats.transfer.submit') }}
			</wt-button>
			<wt-button
				:color="ButtonColor.SECONDARY"
				@click="emit('close')"
			>
				{{ t('reusable.cancel') }}
			</wt-button>
		</template>
	</wt-popup>
</template>

<script
	setup
	lang="ts"
>
import { ButtonColor, ComponentSize } from '@webitel/ui-sdk/enums';
import { storeToRefs } from 'pinia';
import { type Component, computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

import TransferAgentsTable from '../../../../../ui/transfer/components/transfer-agents-table.vue';
import { TransferTab } from '../../../../../ui/transfer/enums/TransferTab.enum';
import { useTransferAgentsDataListStore } from '../../../../../ui/transfer/store/transferAgentsDataList';
import { useChatTransfersStore } from '../store/chat-transfers';
import { useTransferBotsDataListStore } from '../store/transferBotsDataList';
import TransferBotsTable from './transfer-bots-table.vue';

const props = defineProps<{
	threadId: string;
}>();

const emit = defineEmits<{
	close: [];
}>();

const { t } = useI18n();
const chatTransfersStore = useChatTransfersStore();
const { dataList: agentRows } = storeToRefs(useTransferAgentsDataListStore());
const { dataList: botRows } = storeToRefs(useTransferBotsDataListStore());

const activeTab = ref<TransferTab>(TransferTab.Agents);

// the field's text apart from what the list searches by: the list moves on
// the debounced `search` event, as in the call transfer popup (ADR-0016)
const searchInput = ref('');
const searchQuery = ref('');
const selectedRowId = ref<string | null>(null);
const isSubmitting = ref(false);

const tabs = computed<
	{
		value: TransferTab;
		text: string;
		component: Component;
	}[]
>(() => [
	// KNOWN-ISSUE(KI-30, WS-48): уточнити в аналітика, чи список агентів для чату той самий, що для дзвінка (без фільтра за каналом chat), і чи потрібні channel-статуси (Busy, Offering, Waiting…)
	{
		value: TransferTab.Agents,
		text: t('objects.agent.agent', 2),
		component: TransferAgentsTable,
	},
	{
		value: TransferTab.Bots,
		text: t('ui.pages.chats.transfer.bots'),
		component: TransferBotsTable,
	},
]);

const activeTabConfig = computed(
	() =>
		tabs.value.find(({ value }) => value === activeTab.value) ?? tabs.value[0],
);

// a tab hands over only the picked row's id; the transfer needs more of the
// row (an agent's user id, a bot's issuer and subject), so it is read from
// the list the row came from
const selectedAgent = computed(() =>
	activeTab.value === TransferTab.Agents
		? agentRows.value.find(({ id }) => id === selectedRowId.value)
		: undefined,
);

const selectedBot = computed(() =>
	activeTab.value === TransferTab.Bots
		? botRows.value.find(({ id }) => id === selectedRowId.value)
		: undefined,
);

// an agent without a user has no contact to transfer the thread to
const canTransfer = computed(
	() =>
		!isSubmitting.value &&
		(!!selectedAgent.value?.userId || !!selectedBot.value),
);

// a new search replaces the list the picked row came from
// KNOWN-ISSUE(KI-49, WS-95): the table store does not drop stale answers, so a
// slow answer to an older query can replace a newer list
function onSearch(search: string): void {
	searchQuery.value = search;
	selectedRowId.value = null;
}

// a row and a search belong to one list, so switching tabs drops both
function onTabChange(tab: { value: TransferTab }): void {
	activeTab.value = tab.value;
	selectedRowId.value = null;
	searchInput.value = '';
	searchQuery.value = '';
}

function sendTransfer(): Promise<boolean> {
	if (selectedAgent.value?.userId)
		return chatTransfersStore.transferToAgent(
			props.threadId,
			selectedAgent.value.userId,
		);
	if (selectedBot.value)
		return chatTransfersStore.transferToBot(props.threadId, selectedBot.value);
	return Promise.resolve(false);
}

// closes once the backend accepted the transfer; a refusal keeps the popup
// open with the picked row for another try
async function transfer(): Promise<void> {
	if (!canTransfer.value) return;

	isSubmitting.value = true;
	try {
		if (await sendTransfer()) emit('close');
	} finally {
		isSubmitting.value = false;
	}
}
</script>

<style scoped>
.chat-transfer-popup__main {
	display: flex;
	flex-direction: column;
	gap: var(--spacing-xs);
	height: 100%;
}

.chat-transfer-popup__list {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
}
</style>
