<template>
	<wt-popup
		:size="ComponentSize.MD"
		:height="ComponentSize.LG"
		@close="callTransferPopupStore.close()"
	>
		<template #title>
			{{ t('ui.call.transfer.title') }}
		</template>

		<template #main>
			<div class="transfer-popup__main">
				<div class="transfer-popup__phone">
					<wt-input-text
						v-model="phone"
						class="transfer-popup__phone-input"
						:label="t('ui.call.transfer.phoneLabel')"
						:placeholder="t('ui.call.transfer.phonePlaceholder')"
						:disabled="isSubmitting"
					/>
					<wt-button
						v-for="mode in transferModes"
						:key="mode"
						:color="TRANSFER_MODE_BUTTON_COLORS[mode]"
						:variant="ButtonVariant.OUTLINED"
						:disabled="isSubmitting || !availability.byPhone[mode]"
						@click="requestTransferToPhone(mode)"
					>
						{{ t(`ui.call.transfer.modes.${mode}`) }}
					</wt-button>
				</div>

				<transfer-tab-list
					v-model:active-tab="activeTab"
					v-model:selected-row-id="selectedRowId"
					:tabs="tabs"
				/>
			</div>
		</template>

		<template #actions>
			<wt-button
				v-for="mode in transferModes"
				:key="mode"
				:color="TRANSFER_MODE_BUTTON_COLORS[mode]"
				:disabled="isSubmitting || !availability.bySelection[mode]"
				@click="requestTransferToRow(mode)"
			>
				{{ t(`ui.call.transfer.modes.${mode}`) }}
			</wt-button>
			<wt-button
				:color="ButtonColor.SECONDARY"
				@click="callTransferPopupStore.close()"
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
import {
	ButtonColor,
	ButtonVariant,
	ComponentSize,
} from '@webitel/ui-sdk/enums';
import { storeToRefs } from 'pinia';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { isActiveCall } from '../../../../../features/calls/scripts/isActiveCall';
import { sanitizeDestination } from '../../../../../features/calls/scripts/sanitizeDestination';
import { useCallsStore } from '../../../../../features/calls/store/calls';
import { useCallTransfersStore } from '../../../../../features/calls/store/callTransfers';
import TransferAgentsTable from '../../../../transfer/components/transfer-agents-table.vue';
import { TransferTab } from '../../../../transfer/enums/TransferTab.enum';
import { useTransferSubmit } from '../composables/useTransferSubmit';
import { TransferMode } from '../enums/TransferMode.enum';
import { TRANSFER_MODE_BUTTON_COLORS } from '../mappings/transferModeButtonColors';
import TransferQueuesTable from '../modules/queues/components/transfer-queues-table.vue';
import TransferUsersTable from '../modules/users/components/transfer-users-table.vue';
import { useTransferUsersDataListStore } from '../modules/users/store/transferUsersDataList';
import { getTransferActionAvailability } from '../scripts/getTransferActionAvailability';
import { useCallTransferPopupStore } from '../store/callTransferPopup';
import type {
	TransferRequest,
	TransferTabConfig,
} from '../types/CallTransfer.types';
import TransferTabList from './transfer-tab-list.vue';

const emit = defineEmits<{
	transfer: [
		request: TransferRequest,
	];
}>();

const { t } = useI18n();
const callsStore = useCallsStore();
const callTransfersStore = useCallTransfersStore();
const callTransferPopupStore = useCallTransferPopupStore();
const { isSubmitting, submitBlindTransfer, submitConsultTransfer } =
	useTransferSubmit();
const { dataList: transferUsers } = storeToRefs(
	useTransferUsersDataListStore(),
);

const transferModes = Object.values(TransferMode);

/**
 * @author Oleksandr Palonnyi
 * the typed number is the agent's own input, so it stays when the tab changes
 * (AC_13.07.12)
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
const phone = ref('');
const activeTab = ref<TransferTab>(TransferTab.Agents);
const selectedRowId = ref<string | null>(null);

/**
 * @author Oleksandr Palonnyi
 * the tab bodies are built one per PR, a tab without a component shows an
 * empty list area; a body takes the search text and owns the selected row
 * through `v-model:selected-row-id`
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
const tabs = computed<TransferTabConfig[]>(() => [
	{
		value: TransferTab.Agents,
		text: t('objects.agent.agent', 2),
		component: TransferAgentsTable,
	},
	{
		value: TransferTab.Queues,
		text: t('objects.queue.queue', 2),
		component: TransferQueuesTable,
	},
	{
		value: TransferTab.Users,
		text: t('objects.user', 2),
		component: TransferUsersTable,
	},
	{
		value: TransferTab.Dialplans,
		text: t('WtApplication.admin.sections.dialplan'),
	},
]);

/**
 * @author Oleksandr Palonnyi
 * the popup holds only the selected row's id, so a Users row's extension is
 * read from the Users tab's store, which is alive while that tab is shown
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-273](https://webitel.atlassian.net/browse/WS-273)
 */
const selectedUserExtension = computed<string | undefined>(() => {
	if (activeTab.value !== TransferTab.Users) return undefined;

	return transferUsers.value.find((user) => user.id === selectedRowId.value)
		?.extension;
});

/**
 * @author Oleksandr Palonnyi
 * a user without an extension has nothing to dial: BLIND is disabled for them
 * and the call stays with the agent (BA, AC_13.07.10, ADR-0028)
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-273](https://webitel.atlassian.net/browse/WS-273)
 */
const hasSelectionDestination = computed(
	() => activeTab.value !== TransferTab.Users || !!selectedUserExtension.value,
);

const availability = computed(() =>
	getTransferActionAvailability({
		phone: phone.value,
		tab: activeTab.value,
		hasSelection: selectedRowId.value !== null,
		hasSelectionDestination: hasSelectionDestination.value,
	}),
);

/**
 * @author Oleksandr Palonnyi
 * only a blind transfer to a typed number is executed so far; the consult
 * to a typed number is a later story and still just emits the request
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
async function requestTransferToPhone(mode: TransferMode): Promise<void> {
	const destinationPhone = sanitizeDestination(phone.value);

	// TECH-DEBT(TD-25): nothing handles this `transfer`
	if (mode !== TransferMode.Blind) {
		emit('transfer', {
			mode,
			destination: {
				kind: 'phone',
				phone: destinationPhone,
			},
		});
		return;
	}

	await blindTransferToNumber(destinationPhone);
}

async function blindTransferToNumber(destination: string): Promise<void> {
	await submitBlindTransfer((callId) =>
		callTransfersStore.blindTransfer(callId, destination),
	);
}

/**
 * @author Oleksandr Palonnyi
 * each tab is transferred to in its own way; what is not executed yet
 * (Dialplans is a later story) still just emits the request
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-273](https://webitel.atlassian.net/browse/WS-273)
 */
async function requestTransferToRow(mode: TransferMode): Promise<void> {
	const rowId = selectedRowId.value;
	if (rowId === null) return;

	if (activeTab.value === TransferTab.Queues) {
		await requestTransferToQueue(mode, rowId);
		return;
	}

	if (mode === TransferMode.Blind && activeTab.value === TransferTab.Users) {
		await blindTransferToUser();
		return;
	}

	if (mode === TransferMode.Consult && activeTab.value === TransferTab.Agents) {
		await submitConsultTransfer((callId) =>
			callTransfersStore.consultTransferToAgent(callId, rowId),
		);
		return;
	}

	emit('transfer', {
		mode,
		destination: {
			kind: 'row',
			tab: activeTab.value,
			rowId,
		},
	});
}

async function requestTransferToQueue(
	mode: TransferMode,
	queueId: string,
): Promise<void> {
	if (mode === TransferMode.Blind) {
		await submitBlindTransfer((callId) =>
			callTransfersStore.blindTransferToQueue(callId, queueId),
		);
		return;
	}

	await submitConsultTransfer((callId) =>
		callTransfersStore.consultTransferToQueue(callId, queueId),
	);
}

/**
 * @author Oleksandr Palonnyi
 * a user is reached on their extension, dialled like a typed number
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-273](https://webitel.atlassian.net/browse/WS-273)
 */
async function blindTransferToUser(): Promise<void> {
	const extension = selectedUserExtension.value;
	if (!extension) return;

	await blindTransferToNumber(extension);
}

const isTransferredCallActive = computed(() =>
	isActiveCall(
		callsStore.getCallById(callTransferPopupStore.transferCallId ?? ''),
	),
);

/**
 * @author Oleksandr Palonnyi
 * a call that ends while the popup is open (the client hung up, or it was
 * ended on another device) has nothing left to transfer
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
watch(
	isTransferredCallActive,
	(isActive) => {
		if (!isActive) callTransferPopupStore.close();
	},
	{
		immediate: true,
	},
);
</script>

<style scoped>
.transfer-popup__main {
	display: flex;
	flex-direction: column;
	gap: var(--spacing-xs);
	height: 100%;
}

.transfer-popup__phone {
	display: flex;
	align-items: flex-end;
	gap: var(--spacing-xs);
}

.transfer-popup__phone-input {
	flex: 1;
}
</style>
