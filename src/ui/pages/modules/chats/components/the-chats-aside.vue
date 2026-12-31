<template>
	<wt-layout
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

import TheChatPreviewsList from './the-chat-previews-list.vue';
</script>
