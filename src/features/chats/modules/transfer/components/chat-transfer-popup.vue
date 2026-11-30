<template>
	<wt-popup
		:size="ComponentSize.MD"
		:height="ComponentSize.LG"
		@close="emit('close')"
	>
		<!-- TODO WS-48-A9: звірити з Figma (node 7912-55881) заголовок, розміри модалки і вигляд вкладок -->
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
import { useTransferAgentsDataListStore } from '../../../../../ui/transfer/store/transferAgentsDataList';
import { ChatTransferTab } from '../enums/ChatTransferTab.enum';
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

const activeTab = ref<ChatTransferTab>(ChatTransferTab.Agents);

// the field's text apart from what the list searches by: the list moves on
// the debounced `search` event, as in the call transfer popup (ADR-0016)
const searchInput = ref('');
const searchQuery = ref('');
const selectedRowId = ref<string | null>(null);
const isSubmitting = ref(false);

const tabs = computed<
	{
		value: ChatTransferTab;
		text: string;
		component: Component;
	}[]
>(() => [
	// TODO WS-48-A5: уточнити в аналітика, чи список агентів для чату той самий, що для дзвінка (без фільтра за каналом chat), і чи потрібні channel-статуси (Busy, Offering, Waiting…)
	{
		value: ChatTransferTab.Agents,
		text: t('objects.agent.agent', 2),
		component: TransferAgentsTable,
	},
	{
		value: ChatTransferTab.Bots,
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
	activeTab.value === ChatTransferTab.Agents
		? agentRows.value.find(({ id }) => id === selectedRowId.value)
		: undefined,
);

const selectedBot = computed(() =>
	activeTab.value === ChatTransferTab.Bots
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
function onSearch(search: string): void {
	searchQuery.value = search;
	selectedRowId.value = null;
}

// a row and a search belong to one list, so switching tabs drops both
function onTabChange(tab: { value: ChatTransferTab }): void {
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
