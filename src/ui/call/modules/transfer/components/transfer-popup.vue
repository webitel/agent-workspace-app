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

				<div class="transfer-popup__list wt-scrollbar">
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
import { type Component, computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { isActiveCall } from '../../../../../features/calls/scripts/isActiveCall';
import { sanitizeDestination } from '../../../../../features/calls/scripts/sanitizeDestination';
import { useCallsStore } from '../../../../../features/calls/store/calls';
import { useCallTransfersStore } from '../../../../../features/calls/store/callTransfers';
import TransferAgentsTable from '../../../../transfer/components/transfer-agents-table.vue';
import { TransferTab } from '../../../../transfer/enums/TransferTab.enum';
import { TransferMode } from '../enums/TransferMode.enum';
import { TRANSFER_MODE_BUTTON_COLORS } from '../mappings/transferModeButtonColors';
import { getTransferActionAvailability } from '../scripts/getTransferActionAvailability';
import { useCallTransferPopupStore } from '../store/callTransferPopup';
import { useTransferUsersDataListStore } from '../store/transferUsersDataList';
import type { TransferRequest } from '../types/CallTransfer.types';
import TransferDialplansTable from './transfer-dialplans-table.vue';
import TransferQueuesTable from './transfer-queues-table.vue';
import TransferUsersTable from './transfer-users-table.vue';

const emit = defineEmits<{
	transfer: [
		request: TransferRequest,
	];
}>();

const { t } = useI18n();
const callsStore = useCallsStore();
const callTransfersStore = useCallTransfersStore();
const callTransferPopupStore = useCallTransferPopupStore();
const { dataList: transferUsers } = storeToRefs(
	useTransferUsersDataListStore(),
);

const transferModes = Object.values(TransferMode);

const phone = ref('');
const activeTab = ref<TransferTab>(TransferTab.Agents);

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
const selectedRowId = ref<string | null>(null);
const isSubmitting = ref(false);

/**
 * @author Oleksandr Palonnyi
 * a tab body takes the search text and owns the selected row through
 * `v-model:selected-row-id`
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-274](https://webitel.atlassian.net/browse/WS-274)
 */
const tabs = computed<
	{
		value: TransferTab;
		text: string;
		component: Component;
	}[]
>(() => [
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
		component: TransferDialplansTable,
	},
]);

const activeTabConfig = computed(
	() =>
		tabs.value.find(({ value }) => value === activeTab.value) ?? tabs.value[0],
);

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
 * a row and a search belong to one list, so switching tabs drops both; the
 * typed number is the agent's own input and stays (AC_13.07.12)
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
function onTabChange(tab: { value: TransferTab }): void {
	activeTab.value = tab.value;
	selectedRowId.value = null;
	searchInput.value = '';
	searchQuery.value = '';
}

/**
 * @author Oleksandr Palonnyi
 * only a blind transfer to a typed number is executed so far; the consult
 * to a typed number is a later story and still just emits the request. On
 * success the popup is left open on purpose: it closes when the call leaves
 * the list, and on failure it keeps the typed number for another try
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

/**
 * @author Oleksandr Palonnyi
 * one path for every blind transfer that keeps the buttons locked once it is
 * accepted: to a number, to a user's extension and to a dialplan
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-274](https://webitel.atlassian.net/browse/WS-274)
 */
async function submitBlindTransfer(
	sendTransfer: (callId: string) => Promise<boolean>,
): Promise<void> {
	const { transferCallId } = callTransferPopupStore;
	if (isSubmitting.value || transferCallId === null) return;

	isSubmitting.value = true;
	const isTransferAccepted = await sendTransfer(transferCallId);

	/**
	 * @author Oleksandr Palonnyi
	 * an accepted blind transfer keeps the buttons disabled: the call is still in
	 * the list until the SDK drops it, and a second click in that gap would send
	 * the transfer again. Only a refusal gives the buttons back for another try
	 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
	 */
	if (!isTransferAccepted) isSubmitting.value = false;
}

async function blindTransferToNumber(destination: string): Promise<void> {
	await submitBlindTransfer((callId) =>
		callTransfersStore.blindTransfer(callId, destination),
	);
}

/**
 * @author Oleksandr Palonnyi
 * only a consult to an Agents row is executed here, a Queues row goes through
 * requestTransferToQueue, a Users row through blindTransferToUser and a
 * Dialplans row through blindTransferToDialplan. Unlike a blind transfer the
 * original call stays in the list, so the popup is closed here on success
 * instead of waiting for the call to leave
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-273](https://webitel.atlassian.net/browse/WS-273)
 * [WS-274](https://webitel.atlassian.net/browse/WS-274)
 */
async function requestTransferToRow(mode: TransferMode): Promise<void> {
	if (selectedRowId.value === null) return;

	if (activeTab.value === TransferTab.Queues) {
		await requestTransferToQueue(mode, selectedRowId.value);
		return;
	}

	if (mode === TransferMode.Blind && activeTab.value === TransferTab.Users) {
		await blindTransferToUser();
		return;
	}

	if (
		mode === TransferMode.Blind &&
		activeTab.value === TransferTab.Dialplans
	) {
		await blindTransferToDialplan(selectedRowId.value);
		return;
	}

	if (mode === TransferMode.Consult && activeTab.value === TransferTab.Agents) {
		const { transferCallId } = callTransferPopupStore;
		if (isSubmitting.value || transferCallId === null) return;

		isSubmitting.value = true;
		try {
			const isConsultPlaced = await callTransfersStore.consultTransferToAgent(
				transferCallId,
				selectedRowId.value,
			);
			if (isConsultPlaced) callTransferPopupStore.close();
		} finally {
			isSubmitting.value = false;
		}
		return;
	}

	emit('transfer', {
		mode,
		destination: {
			kind: 'row',
			tab: activeTab.value,
			rowId: selectedRowId.value,
		},
	});
}

/**
 * @author Oleksandr Palonnyi
 * a blind transfer to a queue ends the call, so the popup is left open and
 * closes when the call leaves the list, as for a number; a consult keeps the
 * original in the list, so the popup is closed here on success
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
async function requestTransferToQueue(
	mode: TransferMode,
	queueId: string,
): Promise<void> {
	const { transferCallId } = callTransferPopupStore;
	if (isSubmitting.value || transferCallId === null) return;

	isSubmitting.value = true;
	try {
		if (mode === TransferMode.Blind) {
			await callTransfersStore.blindTransferToQueue(transferCallId, queueId);
			return;
		}

		const isConsultPlaced = await callTransfersStore.consultTransferToQueue(
			transferCallId,
			queueId,
		);
		if (isConsultPlaced) callTransferPopupStore.close();
	} finally {
		isSubmitting.value = false;
	}
}

/**
 * @author Oleksandr Palonnyi
 * a user is reached on their extension, dialled like a typed number, so the
 * call ends and the popup waits for it to leave the list
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-273](https://webitel.atlassian.net/browse/WS-273)
 */
async function blindTransferToUser(): Promise<void> {
	const extension = selectedUserExtension.value;
	if (!extension) return;

	await blindTransferToNumber(extension);
}

/**
 * @author Oleksandr Palonnyi
 * a dialplan is transferred to by its id, and the call ends as for a number, so
 * the popup waits for it to leave the list
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-274](https://webitel.atlassian.net/browse/WS-274)
 */
async function blindTransferToDialplan(dialplanId: string): Promise<void> {
	await submitBlindTransfer((callId) =>
		callTransfersStore.blindTransferToDialplan(callId, dialplanId),
	);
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

.transfer-popup__list {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
}
</style>
