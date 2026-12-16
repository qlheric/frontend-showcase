<script setup lang="ts">
import type { Tone } from '../types';

const props = withDefaults(
  defineProps<{
    tone?: Tone;
    variant?: 'subtle' | 'solid' | 'outline';
    size?: 'sm' | 'md';
    dot?: boolean;
  }>(),
  { tone: 'neutral', variant: 'subtle', size: 'md', dot: false },
);
</script>

<template>
  <span
    class="ui-badge"
    :class="[`ui-badge--${props.tone}`, `ui-badge--${props.variant}`, `ui-badge--${props.size}`]"
  >
    <span v-if="props.dot" class="ui-badge__dot" aria-hidden="true" />
    <slot />
  </span>
</template>

<style scoped>
.ui-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  border: 1px solid transparent;
  border-radius: var(--badge-radius);
  font-weight: var(--badge-font-weight);
  line-height: 1;
  white-space: nowrap;
}

.ui-badge--sm {
  height: 18px;
  padding-inline: 6px;
  font-size: 11px;
}

.ui-badge--md {
  height: var(--badge-height);
  padding-inline: var(--badge-padding-x);
  font-size: var(--badge-font-size);
}

.ui-badge__dot {
  width: 6px;
  height: 6px;
  border-radius: var(--radius-full);
  background-color: currentColor;
}

/* subtle */
.ui-badge--subtle.ui-badge--neutral {
  background-color: var(--color-bg-sunken);
  border-color: var(--color-border-subtle);
  color: var(--color-text-secondary);
}

.ui-badge--subtle.ui-badge--brand {
  background-color: var(--color-feedback-brand-bg);
  border-color: var(--color-feedback-brand-border);
  color: var(--color-feedback-brand-text);
}

.ui-badge--subtle.ui-badge--success {
  background-color: var(--color-feedback-success-bg);
  border-color: var(--color-feedback-success-border);
  color: var(--color-feedback-success-text);
}

.ui-badge--subtle.ui-badge--warning {
  background-color: var(--color-feedback-warning-bg);
  border-color: var(--color-feedback-warning-border);
  color: var(--color-feedback-warning-text);
}

.ui-badge--subtle.ui-badge--danger {
  background-color: var(--color-feedback-danger-bg);
  border-color: var(--color-feedback-danger-border);
  color: var(--color-feedback-danger-text);
}

.ui-badge--subtle.ui-badge--info {
  background-color: var(--color-feedback-info-bg);
  border-color: var(--color-feedback-info-border);
  color: var(--color-feedback-info-text);
}

/* solid */
.ui-badge--solid.ui-badge--neutral {
  background-color: var(--color-solid-neutral-bg);
  color: var(--color-solid-neutral-text);
}

.ui-badge--solid.ui-badge--brand {
  background-color: var(--color-solid-brand-bg);
  color: var(--color-solid-brand-text);
}

.ui-badge--solid.ui-badge--success {
  background-color: var(--color-solid-success-bg);
  color: var(--color-solid-success-text);
}

.ui-badge--solid.ui-badge--warning {
  background-color: var(--color-solid-warning-bg);
  color: var(--color-solid-warning-text);
}

.ui-badge--solid.ui-badge--danger {
  background-color: var(--color-solid-danger-bg);
  color: var(--color-solid-danger-text);
}

.ui-badge--solid.ui-badge--info {
  background-color: var(--color-solid-info-bg);
  color: var(--color-solid-info-text);
}

/* outline */
.ui-badge--outline {
  background-color: transparent;
}

.ui-badge--outline.ui-badge--neutral {
  border-color: var(--color-border-default);
  color: var(--color-text-secondary);
}

.ui-badge--outline.ui-badge--brand {
  border-color: var(--color-border-brand);
  color: var(--color-text-brand);
}

.ui-badge--outline.ui-badge--success {
  border-color: var(--color-feedback-success-border);
  color: var(--color-text-success);
}

.ui-badge--outline.ui-badge--warning {
  border-color: var(--color-feedback-warning-border);
  color: var(--color-text-warning);
}

.ui-badge--outline.ui-badge--danger {
  border-color: var(--color-feedback-danger-border);
  color: var(--color-text-danger);
}

.ui-badge--outline.ui-badge--info {
  border-color: var(--color-feedback-info-border);
  color: var(--color-text-info);
}
</style>
