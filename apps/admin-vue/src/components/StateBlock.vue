<script setup lang="ts">
import AppIcon from './AppIcon.vue';
import type { IconName } from './icons';

const props = withDefaults(
  defineProps<{
    title: string;
    description?: string;
    tone?: 'error' | 'empty' | 'info' | 'forbidden';
    icon?: IconName;
    compact?: boolean;
  }>(),
  { tone: 'empty', icon: 'inbox', compact: false },
);

const DEFAULT_ICON: Record<string, IconName> = {
  error: 'alert',
  empty: 'inbox',
  info: 'sparkles',
  forbidden: 'lock',
};
</script>

<template>
  <div
    class="state-block"
    :class="[`state-block--${props.tone}`, { 'is-compact': props.compact }]"
    :role="props.tone === 'error' ? 'alert' : 'status'"
  >
    <span class="state-block__icon" aria-hidden="true">
      <AppIcon :name="props.icon ?? DEFAULT_ICON[props.tone] ?? 'inbox'" :size="22" />
    </span>
    <div class="state-block__body">
      <h3 class="state-block__title">{{ props.title }}</h3>
      <p v-if="props.description" class="state-block__desc">{{ props.description }}</p>
    </div>
    <div v-if="$slots.default" class="state-block__actions">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.state-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-10) var(--space-6);
  border: 1px dashed var(--color-border-default);
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-surface);
  text-align: center;
}

.state-block.is-compact {
  padding: var(--space-6) var(--space-4);
}

.state-block__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-full);
  background-color: var(--color-bg-raised);
  color: var(--color-text-secondary);
}

.state-block--error .state-block__icon {
  background-color: var(--color-feedback-danger-bg);
  color: var(--color-feedback-danger-text);
}

.state-block--forbidden .state-block__icon {
  background-color: var(--color-feedback-warning-bg);
  color: var(--color-feedback-warning-text);
}

.state-block--info .state-block__icon {
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
}

.state-block__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  max-width: 46ch;
}

.state-block__title {
  margin: 0;
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
}

.state-block__desc {
  margin: 0;
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  line-height: var(--font-line-height-normal);
}

.state-block__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-2);
  margin-top: var(--space-1);
}
</style>
