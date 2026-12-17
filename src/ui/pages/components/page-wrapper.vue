<template>
  <wt-layout :density="ComponentDensity.COMPACT">
    <wt-content-wrapper align="stretch">
      <div class="page-wrapper__header">
        <slot name="header" />
        <wt-tabs
            v-if="tabs.length"
            :current="currentTab"
            :tabs="tabs"
            @change="changeTab"
        />
        <div v-if="actionsPanel" class="page-wrapper__actions-panel">
          <slot name="actions-panel" />
        </div>
      </div>
    </wt-content-wrapper>

    <wt-content-wrapper align="stretch" class="page-wrapper__main">
      <slot name="main" />
    </wt-content-wrapper>
  </wt-layout>
</template>

<script lang="ts" setup>
import { WtLayout } from '@webitel/ui-sdk/components';
import { ComponentDensity } from '@webitel/ui-sdk/enums';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

export interface WsPageTab {
	text: string;
	value: string;
	pathName: string;
}

const props = withDefaults(
	defineProps<{
		actionsPanel?: boolean;
		tabs?: WsPageTab[];
	}>(),
	{
		actionsPanel: true,
		tabs: () => [],
	},
);

const route = useRoute();
const router = useRouter();

const currentTab = computed(() =>
	props.tabs.find(({ pathName }) => pathName === route.name),
);

const changeTab = ({ pathName }: WsPageTab) => {
	if (pathName === route.name) return;
	router.push({
		name: pathName,
	});
};
</script>

<style scoped>
.page-wrapper__header,
.page-wrapper__actions-panel {
  display: flex;
  align-items: center;
}

.page-wrapper__header {
  justify-content: space-between;
}

.page-wrapper__main {
  flex: 1 1 auto;
  min-height: 0;
}
</style>
