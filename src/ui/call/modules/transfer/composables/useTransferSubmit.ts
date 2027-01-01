import { ref } from 'vue';

import { useCallTransferPopupStore } from '../store/callTransferPopup';

type SendTransfer = (callId: string) => Promise<boolean>;

/**
 * @author Oleksandr Palonnyi
 * sends a transfer of the call the popup was opened for, one at a time. The
 * popup chooses what to send; this holds what is the same for every
 * destination: the lock on the buttons and when the popup closes
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
export function useTransferSubmit() {
	const callTransferPopupStore = useCallTransferPopupStore();
	const isSubmitting = ref(false);

	/**
	 * @author Oleksandr Palonnyi
	 * an accepted blind transfer keeps the buttons disabled: the call is still in
	 * the list until the SDK drops it, and a second click in that gap would send
	 * the transfer again. The popup closes once the call is no longer active. Only
	 * a refusal gives the buttons back for another try
	 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
	 */
	async function submitBlindTransfer(
		sendTransfer: SendTransfer,
	): Promise<void> {
		const { transferCallId } = callTransferPopupStore;
		if (isSubmitting.value || transferCallId === null) return;

		isSubmitting.value = true;
		let isTransferAccepted = false;
		try {
			isTransferAccepted = await sendTransfer(transferCallId);
		} finally {
			if (!isTransferAccepted) isSubmitting.value = false;
		}
	}

	/**
	 * @author Oleksandr Palonnyi
	 * unlike a blind transfer, a consult keeps the original call in the list, so
	 * the popup is closed here on success instead of waiting for the call to leave
	 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
	 */
	async function submitConsultTransfer(
		sendTransfer: SendTransfer,
	): Promise<void> {
		const { transferCallId } = callTransferPopupStore;
		if (isSubmitting.value || transferCallId === null) return;

		isSubmitting.value = true;
		try {
			const isConsultPlaced = await sendTransfer(transferCallId);
			if (isConsultPlaced) callTransferPopupStore.close();
		} finally {
			isSubmitting.value = false;
		}
	}

	return {
		isSubmitting,
		submitBlindTransfer,
		submitConsultTransfer,
	};
}
