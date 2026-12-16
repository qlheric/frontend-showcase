<script setup lang="ts" generic="T extends string">
import { ref } from 'vue';

const props = withDefaults(
  defineProps<{
    modelValue: T;
    options: readonly { value: T; label: string }[];
    ariaLabel: string;
    size?: 'sm' | 'md';
  }>(),
  { size: 'md' },
);

const emit = defineEmits<{ 'update:modelValue': [value: T] }>();

const buttons = ref<HTMLButtonElement[]>([]);

function select(value: T, index?: number): void {
  emit('update:modelValue', value);
  if (index !== undefined) buttons.value[index]?.focus();
}

function onKeydown(event: KeyboardEvent, index: number): void {
  const count = props.options.length;
  if (count === 0) return;
  let next: number | null = null;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % count;
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + count) % count;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = count - 1;
  if (next === null) return;
  event.preventDefault();
  const option = props.options[next];
  if (option) select(option.value, next);
}

function setButtonRef(el: Element | { $el?: Element } | null, index: number): void {
  const node = el && '$el' in el ? el.$el : el;
  if (node instanceof HTMLButtonElement) buttons.value[index] = node;
}
</script>

<template>
  <div class="segmented" :class="`segmented--${props.size}`" role="radiogroup" :aria-label="props.ariaLabel">
    <button
      v-for="(option, index) in props.options"
      :key="option.value"
      :ref="(el) => setButtonRef(el as Element | { $el?: Element } | null, index)"
      type="button"
      role="radio"
      class="segmented__item"
      :class="{ 'is-active': option.value === props.modelValue }"
      :aria-checked="option.value === props.modelValue"
      :tabindex="option.value === props.modelValue ? 0 : -1"
      @click="select(option.value)"
      @keydown="onKeydown($event, index)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.segmented {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-sunken);
}

.segmented__item {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 28px;
  padding: 0 var(--space-3);
  border: 1px solid transparent;
  border-radius: calc(var(--radius-md) - 2px);
  background: transparent;
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color var(--motion-duration-fast) var(--motion-easing-standard),
    color var(--motion-duration-fast) var(--motion-easing-standard),
    border-color var(--motion-duration-fast) var(--motion-easing-standard);
}

.segmented--sm .segmented__item {
  min-height: 24px;
  padding: 0 var(--space-2);
  font-size: var(--font-size-xs);
}

.segmented__item:hover {
  color: var(--color-text-primary);
  background-color: var(--color-action-ghost-bg-hover);
}

.segmented__item.is-active {
  background-color: var(--color-bg-raised);
  border-color: var(--color-border-default);
  color: var(--color-text-primary);
  box-shadow: var(--shadow-sm);
}

.segmented__item:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: 1px;
}
</style>
