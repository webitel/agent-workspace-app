<template>
	<wt-layout
		:density="ComponentDensity.COMPACT"
		:default-width="320"
		resizable
	>
		<the-chat-previews-list />
	</wt-layout>
</template>

<script
	setup
	lang="ts"
>
import { WtLayout } from '@webitel/ui-sdk/components';
import { ComponentDensity } from '@webitel/ui-sdk/enums';

import TheChatPreviewsList from './the-chat-previews-list.vue';
</script>
