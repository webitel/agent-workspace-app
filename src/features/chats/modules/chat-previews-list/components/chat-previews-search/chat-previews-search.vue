<template>
    <wt-search-bar
        class="chat-previews-search"
        :value="draft"
        full-width
        @input="draft = $event"
        @search="chatPreviewsListStore.setQuery($event)"
    />
</template>

<script setup lang="ts">
import { WtSearchBar } from '@webitel/ui-sdk/components';
import { ref } from 'vue';

import { useChatPreviewsListStore } from '../../store/chat-previews-list';

const chatPreviewsListStore = useChatPreviewsListStore();

// what is typed; the list is searched when the search bar says typing paused
const draft = ref(chatPreviewsListStore.query);
</script>
