<template>
	<!-- no status and no actions: a closed chat has no deadline to keep and
	     nothing to end or transfer (ADR-0010) -->
	<!-- KNOWN-ISSUE(KI-26): no Reopen: the chat backend cannot bring a closed
	     chat back (AC_04.01.06) -->
	<task-top-bar
		class="closed-chat-top-bar"
		:name="header.name"
		:subtitle="header.queueName"
		:subtitle-label="t('objects.queue.queue')"
	>
		<template #leading>
			<wt-icon icon="lock" />
			<wt-avatar
				:username="header.name"
				size="sm"
			/>
		</template>
	</task-top-bar>
</template>

<script
	setup
	lang="ts"
>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { useHotkey } from '../../../../../ui/hotkeys/composables/useHotkey';
import { HotkeyAction } from '../../../../../ui/hotkeys/enums/HotkeyAction.enum';
import TaskTopBar from '../../../../../ui/task-top-bar/task-top-bar.vue';
import type { ILeftThread } from '../../../types/ChatSession.types';
import { toClosedChatHeader } from '../scripts/toClosedChatHeader';

const props = defineProps<{
	thread: ILeftThread;
}>();

const { t } = useI18n();

const header = computed(() => toClosedChatHeader(props.thread));

/**
 * @author Polina Sukhorukova
 * The closed chat on screen is the target of Alt+E and Alt+T, as an open chat
 * is, and has nothing to end or transfer: the bar takes both and does nothing,
 * so the agent reading it never hangs up or transfers the live call (ADR-0033)
 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
 */
const keepFromLiveCall = () => {};
useHotkey(HotkeyAction.End, keepFromLiveCall);
useHotkey(HotkeyAction.ToggleTransfer, keepFromLiveCall);
</script>
