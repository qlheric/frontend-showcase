<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { UiButton } from '@showcase/ui-vue';
import AppIcon from '@/components/AppIcon.vue';
import StateBlock from '@/components/StateBlock.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const requestedPath = computed(() => route.fullPath || '/');

function goDashboard(): void {
  void router.push({ name: 'dashboard' });
}
</script>

<template>
  <div class="status-page">
    <div class="status-page__inner">
      <p class="status-page__code mono" aria-hidden="true">{{ t('notFound.code') }}</p>
      <StateBlock
        tone="empty"
        icon="search"
        :title="t('notFound.title')"
        :description="t('notFound.desc')"
      >
        <UiButton variant="primary" @click="goDashboard">
          <template #icon><AppIcon name="arrow-left" :size="15" /></template>
          {{ t('notFound.backDashboard') }}
        </UiButton>
      </StateBlock>
      <p class="status-page__requested mono">
        {{ t('notFound.requested', { path: requestedPath }) }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.status-page {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100%;
  padding: var(--space-6) var(--space-4);
}

.status-page__inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
  width: 100%;
  max-width: 560px;
}

.status-page__code {
  margin: 0;
  font-size: clamp(48px, 9vw, 76px);
  font-weight: var(--font-weight-semibold);
  line-height: 1;
  letter-spacing: -0.04em;
  color: color-mix(in srgb, var(--color-text-primary) 16%, transparent);
  user-select: none;
}

.status-page__inner :deep(.state-block) {
  width: 100%;
}

.status-page__requested {
  margin: 0;
  padding: 4px 10px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-sunken);
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
  overflow-wrap: anywhere;
  text-align: center;
}
</style>
