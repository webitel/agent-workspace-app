<template>
    <wt-layout v-if="isOpen" :default-width="320" class="workspace-sidebar">
        <div v-if="content" class="workspace-sidebar__content wt-scrollbar">
            <component :is="content.component" v-bind="content.props" />
        </div>
    </wt-layout>
</template>

<script setup lang="ts">
import { WtLayout } from '@webitel/ui-sdk/components';
import { storeToRefs } from 'pinia';
import { useSidebarContent } from '../composables/useSidebarContent';
import { useSidebarRouteReset } from '../composables/useSidebarRouteReset';
import { useWorkspaceSidebarStore } from '../store/workspace-sidebar';

const { isOpen } = storeToRefs(useWorkspaceSidebarStore());

const { content } = useSidebarContent();

useSidebarRouteReset();
</script>

<style scoped>
/**
 * @author Oleksandr Palonnyi
 * TECH-DEBT(TD-32): overrides the layout's Compact padding, set before the
 * layouts took it from the density
 * [WS-225](https://webitel.atlassian.net/browse/WS-225)
 */
.workspace-sidebar {
    padding: var(--spacing-xs);
}
.workspace-sidebar__content {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: var(--spacing-xs);
}
</style>
