<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { UiButton } from '@showcase/ui-vue';
import AppIcon from '@/components/AppIcon.vue';
import StateBlock from '@/components/StateBlock.vue';
import { isPermission } from '@/permissions';
import { useSessionStore } from '@/stores/session';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const session = useSessionStore();

const requestedPath = computed(() => {
  const value = route.query.path;
  return typeof value === 'string' && value !== '' ? value : '/';
});

const neededPermission = computed(() => {
  const value = route.query.need;
  return isPermission(value) ? value : null;
});

const description = computed(() => {
  const permission = neededPermission.value;
  if (!permission) return t('forbidden.hint');
  return t('forbidden.desc', {
    role: t(`roles.${session.role}`),
    permission: t(`permissions.labels.${permission}`),
  });
});

function goDashboard(): void {
  void router.push({ name: 'dashboard' });
}
</script>

<template>
  <div class="status-page">
    <div class="status-page__inner">
      <p class="status-page__code mono" aria-hidden="true">{{ t('forbidden.code') }}</p>
      <StateBlock tone="forbidden" :title="t('forbidden.title')" :description="description">
        <UiButton variant="primary" @click="goDashboard">
          <template #icon><AppIcon name="arrow-left" :size="15" /></template>
          {{ t('forbidden.backDashboard') }}
        </UiButton>
      </StateBlock>
      <p class="status-page__hint">{{ t('forbidden.hint') }}</p>
      <p class="status-page__requested mono">
        {{ t('forbidden.requested', { path: requestedPath }) }}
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

.status-page__hint {
  margin: 0;
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  text-align: center;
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
