<template>
    <main class="the-agent-workspace">
        <wt-page
            :navigation-rail="navRail"
            @navigation-select="onNavSelect"
        >
            <template #header>
                <the-workspace-header />
            </template>
            <section class="workspace-content-wrapper">
                <div class="workspace-content-row">
                    <router-view class="workspace-content" />
                    <the-workspace-sidebar />
                </div>
                <the-task-dock-panel />
            </section>
            <the-notifications-layer />
        </wt-page>
        <the-connection-lost-popup />
    </main>
</template>

<script
    setup
    lang="ts"
>
import { WtPage } from '@webitel/ui-sdk/components';

import TheConnectionLostPopup from '../../ui/connection-lost/components/the-connection-lost-popup.vue';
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
.the-agent-workspace {
    height: 100vh;
}

/* groups the layouts; the nav rail stays out of it */
.workspace-content-wrapper {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--wt-page-body-gap);
    min-width: 0;
}

.workspace-content-row {
    flex: 1;
    display: flex;
    gap: var(--wt-page-body-gap);
    min-width: 0;
    min-height: 0;
}

/* routed page root: either a wt-layout or a group of them */
.workspace-content {
    flex: 1 1 0;
}
</style>
