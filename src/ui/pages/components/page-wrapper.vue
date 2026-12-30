<template>
  <wt-content-wrapper align="stretch">
    <div class="page-wrapper__header">
      <slot name="header" />
      <wt-tabs
        v-if="tabs.length"
        :current="currentTab"
        :tabs="tabs"
        @change="changeTab"
      >
        <template
          v-for="tab in tabs"
          :key="tab.value"
          #[tab.value]="scope"
        >
          <slot
            :name="tab.value"
            v-bind="scope"
          />
        </template>
      </wt-tabs>
      <div
        v-if="actionsPanel"
        class="page-wrapper__actions-panel"
      >
        <slot name="actions-panel" />
      </div>
    </div>
  </wt-content-wrapper>

  <wt-content-wrapper align="stretch" class="page-wrapper__main">
    <slot name="main" />
  </wt-content-wrapper>
</template>

<script lang="ts" setup>
import { WtContentWrapper } from '@webitel/ui-sdk/components';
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

/**
 * @author Oleksandr Palonnyi
 * TECH-DEBT(TD-33): no toolbar padding, so the tabs sit closer to the edge
 * than on Chats and in the call window
 * [WS-225](https://webitel.atlassian.net/browse/WS-225)
 */
.page-wrapper__header {
  justify-content: space-between;
}

.page-wrapper__main {
  flex: 1 1 auto;
  min-height: 0;
}
</style>
