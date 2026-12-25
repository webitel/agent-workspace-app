<template>
	<section
		v-if="call"
		class="the-call-window"
	>
		<div class="the-call-window__toolbar">
			<wt-tabs
				class="the-call-window__tabs"
				:current="{ value: activeTab }"
				:tabs="tabs"
				@change="handleTabChange"
			/>
			<sidebar-toggle-btn />
		</div>

		<wt-divider />

		<call-top-bar
			class="the-call-window__top-bar"
			@transfer="callTransferPopupStore.open(callId)"
			:call="call"
		/>

		<keep-alive>
			<component
				:is="currentTab.is"
				v-bind="currentTab.props"
				class="the-call-window__panel"
			/>
		</keep-alive>
	</section>
</template>

<script
	setup
	lang="ts"
>
import { WtDivider, WtTabs } from '@webitel/ui-sdk/components';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import CallTopBar from '../../../../../features/calls/components/call-top-bar/call-top-bar.vue';
import CallInfo from '../../../../../features/calls/modules/info/components/call-info/call-info.vue';
import { useCallsStore } from '../../../../../features/calls/store/calls';
import TheProcessingForm from '../../../../../features/processing/components/the-processing-form.vue';
import TheReporting from '../../../../../features/processing/components/the-reporting.vue';
import { useProcessingStore } from '../../../../../features/processing/store/processing';
import { useCallTransferPopupStore } from '../../../../call/modules/transfer/store/callTransferPopup';
import SidebarToggleBtn from '../../../components/sidebar-toggle-btn.vue';

type CallWindowTab = 'info' | 'processing';

interface CallWindowTabItem {
	value: CallWindowTab;
	text: string;
}

const { t } = useI18n();
const route = useRoute();
const callsStore = useCallsStore();
const callTransferPopupStore = useCallTransferPopupStore();
const callId = computed(() => route.params.callId as string);

const call = computed(() => callsStore.getCallById(callId.value));

// A manual dial or an internal call has no task, and so never a form
// (WS-91). The SDK back-fills the task when it arrives after the call.
const task = computed(() => call.value?.task ?? null);
const processing = computed(() =>
	task.value ? useProcessingStore(task.value) : null,
);
const hasForm = computed(() => Boolean(processing.value?.hasForm));
const isPostProcessing = computed(() =>
	Boolean(processing.value?.isPostProcessing),
);

/**
 * @author Oleksandr Palonnyi
 * A queue with post-processing but no form schema still needs the tab: the
 * agent finishes with Reporting there instead (ADR-0039). The SDK allows it
 * from the call's answer on, as cc-workspaces showed it. The queue's form flag
 * (`task.hasForm`), not the form itself, rules it out: a queue with a schema
 * sends its form later (on bridge, mid-call, between two forms), and Reporting
 * must not stand in for it meanwhile.
 * [WS-205](https://webitel.atlassian.net/browse/WS-205) [FE][NWS] Не відображається вкладка Post-processing, якщо в черзі увімкнено постобробку без схеми постобробки
 */
const canReport = computed(
	() => !task.value?.hasForm && Boolean(call.value?.allowReporting),
);
const hasProcessingTab = computed(() => hasForm.value || canReport.value);

/**
 * @author Oleksandr Palonnyi
 * Post-processing is where an unfinished form or report belongs; otherwise
 * the variables.
 * [WS-205](https://webitel.atlassian.net/browse/WS-205) [FE][NWS] Не відображається вкладка Post-processing, якщо в черзі увімкнено постобробку без схеми постобробки
 */
const defaultTab = (): CallWindowTab =>
	hasProcessingTab.value && isPostProcessing.value ? 'processing' : 'info';

const activeTab = ref<CallWindowTab>(defaultTab());

/**
 * @author Oleksandr Palonnyi
 * Post-processing comes and goes with the form or Reporting, and neither
 * arriving mid-call pulls the agent away from Info.
 * [WS-183](https://webitel.atlassian.net/browse/WS-183) [FE][NWS] Сторінка активного дзвінка: відображаються неактивні вкладки Interactions, Screenshots, Contact та iFrame
 * [WS-205](https://webitel.atlassian.net/browse/WS-205) [FE][NWS] Не відображається вкладка Post-processing, якщо в черзі увімкнено постобробку без схеми постобробки
 */
const tabs = computed<CallWindowTabItem[]>(() => [
	...(hasProcessingTab.value
		? [
				{
					value: 'processing' as const,
					text: t('ui.processing.postProcessing.title'),
				},
			]
		: []),
	{
		value: 'info',
		text: t('ui.reusable.info'),
	},
	/**
	 * @author Oleksandr Palonnyi
	 * Not in the MVP: US_13.02 (WS-91) scopes the Call window to Info and
	 * Post-processing only. Interactions and Contact are separate stories
	 * (US_03.04, US_03.05) not taken yet; Screenshots and iFrame are in the
	 * DES-711 mockup only. Shown disabled, they read as broken (WS-183).
	 * Restore a tab here, without `disabled`, once its content is built.
	 * [WS-183](https://webitel.atlassian.net/browse/WS-183) [FE][NWS] Сторінка активного дзвінка: відображаються неактивні вкладки Interactions, Screenshots, Contact та iFrame
	 */
	// {
	// 	value: 'interaction',
	// 	text: t('ui.reusable.interactions'),
	// },
	// {
	// 	value: 'screenshots',
	// 	text: t('objects.screenshots', 2),
	// },
	// {
	// 	value: 'contact',
	// 	text: t('objects.contact'),
	// },
	// {
	// 	value: 'iframe',
	// 	text: t('ui.pages.calls.tabs.iframe'),
	// },
]);

function handleTabChange(tab: CallWindowTabItem) {
	activeTab.value = tab.value;
}

/**
 * @author Oleksandr Palonnyi
 * keep-alive preserves each panel (form input, table sort) across switches;
 * leaving the window altogether keeps the input too, since it lives on the SDK
 * form (ADR-0004, AC_13.02.04) or in the attempt's reporting store (ADR-0039).
 * [WS-205](https://webitel.atlassian.net/browse/WS-205) [FE][NWS] Не відображається вкладка Post-processing, якщо в черзі увімкнено постобробку без схеми постобробки
 */
const currentTab = computed(() => {
	if (activeTab.value === 'processing' && task.value) {
		return {
			is: hasForm.value ? TheProcessingForm : TheReporting,
			props: {
				task: task.value,
			},
		};
	}
	return {
		is: CallInfo,
		props: {
			call: call.value,
		},
	};
});

/**
 * @author Oleksandr Palonnyi
 * Opening a call lands on its form or Reporting when it is already in
 * post-processing.
 * [WS-205](https://webitel.atlassian.net/browse/WS-205) [FE][NWS] Не відображається вкладка Post-processing, якщо в черзі увімкнено постобробку без схеми постобробки
 */
watch(callId, () => {
	activeTab.value = defaultTab();
});

/**
 * @author Oleksandr Palonnyi
 * The call ending with a form or report waiting — or a form landing once it
 * has ended — is the cue to fill it in.
 * [WS-205](https://webitel.atlassian.net/browse/WS-205) [FE][NWS] Не відображається вкладка Post-processing, якщо в черзі увімкнено постобробку без схеми постобробки
 */
watch(
	() => hasProcessingTab.value && isPostProcessing.value,
	(value) => {
		if (value) activeTab.value = 'processing';
	},
);

/**
 * @author Oleksandr Palonnyi
 * Nothing left to show on the tab once the form and Reporting are gone.
 * [WS-205](https://webitel.atlassian.net/browse/WS-205) [FE][NWS] Не відображається вкладка Post-processing, якщо в черзі увімкнено постобробку без схеми постобробки
 */
watch(hasProcessingTab, (value) => {
	if (!value && activeTab.value === 'processing') activeTab.value = 'info';
});
</script>

<style scoped>
/**
 * @author Oleksandr Palonnyi
 * TECH-DEBT(TD-31): a plain section in the shell's layout, not a
 * wt-content-wrapper, so it keeps a gap of its own
 * [WS-225](https://webitel.atlassian.net/browse/WS-225)
 */
.the-call-window {
	flex: 1;
	display: flex;
	flex-direction: column;
	gap: var(--wt-ws-layout-sizes-root-gap);
	height: 100%;
	min-height: 0;
	min-width: 0;
}

/* the page toolbar of DES-730 */
.the-call-window__toolbar {
	flex: 0 0 auto;
	display: flex;
	align-items: center;
	gap: var(--wt-ws-page-toolbar-sizes-gap);
	padding: var(--wt-ws-page-toolbar-sizes-padding-y)
		var(--wt-ws-page-toolbar-sizes-padding-right)
		var(--wt-ws-page-toolbar-sizes-padding-y)
		var(--wt-ws-page-toolbar-sizes-padding-left);
	border-radius: var(--wt-ws-page-toolbar-sizes-border-radius);
	background: var(--wt-ws-page-toolbar-colors-background);
}

.the-call-window__tabs {
	--tab-gap: var(--wt-ws-page-toolbar-sizes-gap);
	--tab-underline-border-radius: var(--border-radius--pill);

	flex: 1;
	min-width: 0;
}

.the-call-window__top-bar {
	flex: 0 0 auto;
}

.the-call-window__panel {
	flex: 1;
	display: flex;
	flex-direction: column;
	min-height: 0;
}
</style>
