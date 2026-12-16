<script setup lang="ts">
import { computed } from 'vue';
import type { ButtonVariant, Size } from '../types';

const props = withDefaults(
  defineProps<{
    variant?: ButtonVariant;
    size?: Size;
    type?: 'button' | 'submit' | 'reset';
    disabled?: boolean;
    loading?: boolean;
    block?: boolean;
    iconOnly?: boolean;
    href?: string;
    target?: string;
    rel?: string;
    ariaLabel?: string;
  }>(),
  {
    variant: 'primary',
    size: 'md',
    type: 'button',
    disabled: false,
    loading: false,
    block: false,
    iconOnly: false,
  },
);

const emit = defineEmits<{ click: [event: MouseEvent] }>();

const tag = computed(() => (props.href ? 'a' : 'button'));
const isDisabled = computed(() => props.disabled || props.loading);

const classes = computed(() => [
  'ui-button',
  `ui-button--${props.variant}`,
  `ui-button--${props.size}`,
  {
    'is-block': props.block,
    'is-loading': props.loading,
    'is-icon-only': props.iconOnly,
  },
]);

function onClick(event: MouseEvent) {
  if (isDisabled.value) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  emit('click', event);
}
</script>

<template>
  <component
    :is="tag"
    :class="classes"
    :type="tag === 'button' ? type : undefined"
    :href="href"
    :target="target"
    :rel="rel"
    :disabled="tag === 'button' ? isDisabled : undefined"
    :aria-disabled="tag === 'a' && isDisabled ? 'true' : undefined"
    :aria-busy="loading || undefined"
    :aria-label="ariaLabel"
    @click="onClick"
  >
    <span v-if="loading" class="ui-button__spinner" aria-hidden="true" />
    <span v-else-if="$slots.icon" class="ui-button__icon" aria-hidden="true">
      <slot name="icon" />
    </span>
    <span v-if="$slots.default" class="ui-button__label"><slot /></span>
    <span v-if="$slots.trailing" class="ui-button__icon" aria-hidden="true">
      <slot name="trailing" />
    </span>
  </component>
</template>

<style scoped>
.ui-button {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--button-gap);
  border: 1px solid transparent;
  border-radius: var(--button-radius);
  font-weight: var(--button-font-weight);
  line-height: 1;
  text-decoration: none;
  white-space: nowrap;
  user-select: none;
  cursor: pointer;
  transition:
    background-color var(--motion-duration-fast) var(--motion-easing-standard),
    border-color var(--motion-duration-fast) var(--motion-easing-standard),
    color var(--motion-duration-fast) var(--motion-easing-standard),
    box-shadow var(--motion-duration-fast) var(--motion-easing-standard);
}

.ui-button--sm {
  height: var(--button-height-sm);
  padding-inline: var(--button-padding-x-sm);
  font-size: var(--button-font-size-sm);
}

.ui-button--md {
  height: var(--button-height-md);
  padding-inline: var(--button-padding-x-md);
  font-size: var(--button-font-size-md);
}

.ui-button--lg {
  height: var(--button-height-lg);
  padding-inline: var(--button-padding-x-lg);
  font-size: var(--button-font-size-lg);
}

.ui-button--primary {
  background-color: var(--color-action-primary-bg);
  border-color: var(--color-action-primary-border);
  color: var(--color-action-primary-text);
}

.ui-button--primary:hover:not(:disabled):not(.is-loading) {
  background-color: var(--color-action-primary-bg-hover);
  border-color: var(--color-action-primary-bg-hover);
}

.ui-button--primary:active:not(:disabled):not(.is-loading) {
  background-color: var(--color-action-primary-bg-active);
}

.ui-button--secondary {
  background-color: var(--color-action-secondary-bg);
  border-color: var(--color-action-secondary-border);
  color: var(--color-action-secondary-text);
}

.ui-button--secondary:hover:not(:disabled):not(.is-loading) {
  background-color: var(--color-action-secondary-bg-hover);
}

.ui-button--secondary:active:not(:disabled):not(.is-loading) {
  background-color: var(--color-action-secondary-bg-active);
}

.ui-button--ghost {
  background-color: var(--color-action-ghost-bg);
  border-color: var(--color-action-ghost-border);
  color: var(--color-action-ghost-text);
}

.ui-button--ghost:hover:not(:disabled):not(.is-loading) {
  background-color: var(--color-action-ghost-bg-hover);
}

.ui-button--ghost:active:not(:disabled):not(.is-loading) {
  background-color: var(--color-action-ghost-bg-active);
}

.ui-button--danger {
  background-color: var(--color-action-danger-bg);
  border-color: var(--color-action-danger-border);
  color: var(--color-action-danger-text);
}

.ui-button--danger:hover:not(:disabled):not(.is-loading) {
  background-color: var(--color-action-danger-bg-hover);
  border-color: var(--color-action-danger-bg-hover);
}

.ui-button--danger:active:not(:disabled):not(.is-loading) {
  background-color: var(--color-action-danger-bg-active);
}

.ui-button:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.ui-button:disabled,
.ui-button[aria-disabled='true'] {
  opacity: 0.55;
  cursor: not-allowed;
}

.ui-button.is-block {
  display: flex;
  width: 100%;
}

.ui-button.is-icon-only {
  padding-inline: 0;
  aspect-ratio: 1;
}

.ui-button__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.1em;
  line-height: 1;
}

.ui-button__spinner {
  width: 1em;
  height: 1em;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: ui-button-spin 0.7s linear infinite;
}

@keyframes ui-button-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
