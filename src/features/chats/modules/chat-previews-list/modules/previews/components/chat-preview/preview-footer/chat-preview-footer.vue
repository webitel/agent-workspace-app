<template>
    <p
        class="chat-preview-footer ws-typo-overline"
        :title="queueName"
    >
        <span class="chat-preview-footer__text">
            <span class="ws-typo-body-1-bold">
                {{ t('objects.queue.queue', 1) }}:
            </span>
            {{ queueName }}
        </span>
        <!--
            expand control (more info, copy chat id): not MVP, hidden until it is built
            task: https://webitel.atlassian.net/browse/WS-63
            story: US_02.03, АС_02.03.01, item 8
            https://webitel.atlassian.net/wiki/spaces/WPR/pages/1688010753/
        -->
        <!-- <wt-icon
            class="chat-preview-footer__expand"
            icon="arrow-down"
            :size="ComponentSize.SM"
            aria-hidden="true"
        /> -->
    </p>
</template>

<script
    lang="ts"
    setup
>
import { useI18n } from 'vue-i18n';

defineProps<{
	queueName: string;
}>();

const { t } = useI18n();
</script>

<style scoped>
.chat-preview-footer {
    display: flex;
    gap: var(--spacing-2xs, 4px);
    align-items: center;
    justify-content: space-between;
}

.chat-preview-footer__text {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}

.chat-preview-footer__expand {
    flex: none;
}
</style>
