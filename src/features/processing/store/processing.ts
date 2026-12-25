import { eventBus } from '@webitel/ui-sdk/scripts';
import { computed, ref, watch } from 'vue';
import { JobState, type Task } from 'webitel-sdk';

import { useWebSocketClient } from '../../../app/api/socket/composables/useWebSocketClient';
import { defineKeyedStore } from '../../../app/scripts/defineKeyedStore';

import type {
	FormBodyElement,
	FormTableActionPayload,
	ProcessingFormAction,
	ProcessingFormData,
	ProcessingProlongation,
} from '../types/ProcessingForm.types';
import { formattingFormBeforeSend } from '../utils/formattingFormBeforeSend';
import {
	clearChangedDependents,
	clearHiddenFields,
} from '../utils/formDependencies';
import { initFormValues } from '../utils/initFormValues';
import { disposeReporting } from './reporting';

type AttemptId = Task['id'];

function notifyError(err: unknown) {
	eventBus.$emit('notification', {
		type: 'error',
		text: err instanceof Error ? err.message : String(err),
	});
}

// See ADR-0004: field values live on the SDK form; this store only holds what
// the SDK does not model, for exactly one task attempt.
const processingStores = defineKeyedStore(
	'processing',
	(_id: AttemptId, task: Task) => {
		// the action in flight; every action is locked while one is
		const submittingActionId = ref<string | null>(null);
		const isSubmitting = computed(() => submittingActionId.value !== null);
		const error = ref<unknown>(null);

		// The SDK's `Form` type is looser than what the backend sends.
		const form = computed(
			() => (task.form as unknown as ProcessingFormData | null) ?? null,
		);
		const hasForm = computed(() => task.hasForm && Boolean(form.value));
		const formTitle = computed(() => form.value?.title ?? '');
		const formBody = computed<FormBodyElement[]>(() => form.value?.body ?? []);
		const formActions = computed<ProcessingFormAction[]>(
			() => form.value?.actions ?? [],
		);

		const isPostProcessing = computed(() => task.state === JobState.Processing);
		const processingTimeoutAt = computed(() => task.processingTimeoutAt);
		const renewalSec = computed(() => task.renewalSec);

		// Base length plus every renewal, counted by the SDK; null until the first
		// `processing` event.
		const processingTotalSec = computed(() => task.totalProcessingSec);
		const prolongation = computed(
			() =>
				(
					task._processing as {
						processing_prolongation?: ProcessingProlongation;
					} | null
				)?.processing_prolongation,
		);
		const remainingProlongations = computed(
			() => prolongation.value?.remaining_prolongations ?? 0,
		);

		// Keeps the SDK form carrying backend-ready values for every channel, so
		// `formAction` and a later `saveForm` both send what the agent sees.
		// TECH-DEBT(TD-5): lost on reload, no autosave
		function syncFields() {
			if (!form.value) return;
			form.value.fields = formattingFormBeforeSend(form.value.body);
		}

		// Seeds initial values once per form. The flag lives on the form itself,
		// so the next form from `setForm()` starts un-initialised on its own.
		function initialize() {
			const current = form.value;
			if (!current?.body.length || current.metadata?.isInited) return;
			initFormValues(current);
			// a hidden field must not send its initialValue
			clearHiddenFields(current.body);
			// first snapshot of the parents' selections, clears nothing
			current.metadata.dependencyKeys = {};
			clearChangedDependents(current.body, current.metadata.dependencyKeys);
			syncFields();
		}

		function change(element: FormBodyElement, value: unknown) {
			const current = form.value;
			// A form saved before the keys existed arrives inited without them:
			// snapshot the selections as they were, or this change has nothing to
			// differ from.
			if (current && !current.metadata.dependencyKeys) {
				current.metadata.dependencyKeys = {};
				clearChangedDependents(current.body, current.metadata.dependencyKeys);
			}
			element.value = value;
			if (current?.metadata.dependencyKeys) {
				clearChangedDependents(current.body, current.metadata.dependencyKeys);
			}
			syncFields();
		}

		// On success the backend drives what happens next — the next form via
		// `setForm()`, or the task leaving the feed — so nothing is reset here.
		async function submit(action: ProcessingFormAction) {
			if (isSubmitting.value || !form.value) return;
			submittingActionId.value = action.id;
			error.value = null;
			try {
				syncFields();
				await task.formAction(action.id, form.value.fields as never);
			} catch (err) {
				error.value = err;
				notifyError(err);
			} finally {
				submittingActionId.value = null;
			}
		}

		// A form-table row button: the backend runs the component's action with
		// the row as its variable (WTEL-6707).
		async function tableAction({
			componentId,
			action,
			row,
		}: FormTableActionPayload) {
			try {
				await task.componentAction(componentId, action, {
					[action]: row,
				} as never);
			} catch (err) {
				notifyError(err);
			}
		}

		// Falls back to the base processing time when the queue sets no
		// prolongation length (the SDK treats a falsy value that way).
		async function renew() {
			try {
				await task.renew(prolongation.value?.prolongation_sec || undefined);
			} catch (err) {
				notifyError(err);
			}
		}

		return {
			submittingActionId,
			isSubmitting,
			error,
			hasForm,
			formTitle,
			formBody,
			formActions,
			isPostProcessing,
			processingTimeoutAt,
			renewalSec,
			processingTotalSec,
			remainingProlongations,
			initialize,
			change,
			submit,
			tableAction,
			renew,
		};
	},
);

// One store per task attempt, for any channel: created by whoever renders the
// attempt, disposed by `watchProcessingDisposal`; components only read it.
export function useProcessingStore(task: Task) {
	return processingStores.use(task.id, task);
}

export function disposeProcessing(attemptId: AttemptId) {
	processingStores.dispose(attemptId);
}

/**
 * Each attempt's processing and reporting stores live exactly as long as its
 * task, whatever the channel: disposed once the task leaves the SDK feed (the SDK drops it at
 * wrap time), never by a component, which may be showing another attempt by
 * then. Started once, at workspace bootstrap; returns the watcher's stop.
 */
export function watchProcessingDisposal() {
	const { tasks } = useWebSocketClient();
	return watch(
		() => (tasks.value ?? []).map((task) => task.id),
		(ids, previousIds = []) => {
			for (const id of previousIds) {
				if (ids.includes(id)) continue;
				disposeProcessing(id);
				disposeReporting(id);
			}
		},
	);
}
