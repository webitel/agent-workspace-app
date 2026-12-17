<template>
    <main class="the-agent-workspace">
        <wt-page
            :density="ComponentDensity.COMPACT"
            :navigation-rail="navRail"
            @navigation-select="onNavSelect"
        >
            <template #header>
                <the-workspace-header />
            </template>
            <router-view name="aside" />
            <wt-layout
                :density="ComponentDensity.COMPACT"
                class="the-agent-workspace__layout"
            >
                <router-view />
                <the-task-dock-panel class="the-agent-workspace__task-dock" />
            </wt-layout>
            <the-workspace-sidebar />
            <the-notifications-layer />
        </wt-page>
    </main>
</template>

<script
    setup
    lang="ts"
>
import { WtLayout, WtPage } from '@webitel/ui-sdk/components';
import { ComponentDensity } from '@webitel/ui-sdk/enums';

import TheWorkspaceHeader from '../../ui/header/components/the-workspace-header.vue';
import { useHotkey } from '../../ui/hotkeys/composables/useHotkey';
import { HotkeyAction } from '../../ui/hotkeys/enums/HotkeyAction.enum';
import { useWorkspaceNavRail } from '../../ui/nav/composables/useWorkspaceNavRail';
import { NUMPAD_NAV_ITEM_ID } from '../../ui/nav/config/navItems.config';
import TheNotificationsLayer from '../../ui/notifications/components/the-notifications-layer.vue';
import { useSocketNotifications } from '../../ui/notifications/composables/useSocketNotifications';
import TheWorkspaceSidebar from '../../ui/sidebar/components/the-workspace-sidebar.vue';
import TheTaskDockPanel from '../../ui/task-dock/components/the-task-dock-panel.vue';

const { navRail, onNavSelect } = useWorkspaceNavRail();
const { subscribeToWebSocketEvents } = useSocketNotifications();

subscribeToWebSocketEvents();

/**
 * @author Polina Sukhorukova
 * Alt+N selects the rail's numpad item, wherever the agent is
 * [WS-164](https://webitel.atlassian.net/browse/WS-164) [NWS][FE] Додати Hotkey у Новий воркспейс
 */
useHotkey(HotkeyAction.ToggleNumpad, () =>
	onNavSelect({
		id: NUMPAD_NAV_ITEM_ID,
	}),
);
</script>

<style scoped>
/**
 * @author Oleksandr Palonnyi
 * the workspace's layouts are compact (square, edge to edge) but the
 * New-WorkSpace design pads them 4px, as its own `ws-layout` tokens say, not
 * the 2px of ui-sdk's compact density; set here, every wt-layout inside takes it
 * [WS-225](https://webitel.atlassian.net/browse/WS-225)
 */
.the-agent-workspace {
    --wt-layout-compact-padding: var(--wt-ws-layout-sizes-root-padding);
    --wt-layout-compact-gap: var(--wt-ws-layout-sizes-root-gap);
    --wt-layout-compact-border-radius: var(--wt-ws-layout-sizes-root-border-radius);

    height: 100vh;
}

/**
 * @author Oleksandr Palonnyi
 * the Layout spec clips the layout's content, but wt-layout does not; an
 * expanding call dock slides up from below the layout's bottom edge and,
 * unclipped, overflows the page into scrollbars for the length of the slide
 * [WS-225](https://webitel.atlassian.net/browse/WS-225)
 */
.the-agent-workspace__layout {
    overflow: hidden;
}

/**
 * @author Oleksandr Palonnyi
 * the call dock is the last child of the shell's one Fluid layout, under whatever
 * page is routed in; a page that does not fill the layout (a call window with
 * no call yet) must not pull it up
 * [WS-225](https://webitel.atlassian.net/browse/WS-225)
 */
.the-agent-workspace__task-dock {
    margin-top: auto;
}
</style>
