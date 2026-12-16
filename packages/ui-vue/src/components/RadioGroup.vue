<script setup lang="ts">
import { computed, useId } from 'vue';
import { RadioGroupIndicator, RadioGroupItem, RadioGroupRoot } from 'reka-ui';
import { useFieldContext } from '../composables/field';
import type { RadioOption } from '../types';

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    options: RadioOption[];
    disabled?: boolean;
    orientation?: 'horizontal' | 'vertical';
    name?: string;
    required?: boolean;
    id?: string;
    ariaDescribedby?: string;
  }>(),
  { disabled: false, orientation: 'vertical' },
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const field = useFieldContext();
const fallbackId = useId();

const groupId = computed(() => props.id ?? field?.inputId.value ?? `ui-radio-${fallbackId}`);
const describedBy = computed(() => props.ariaDescribedby ?? field?.describedBy.value);

function onUpdate(value: unknown) {
  if (value === undefined || value === null) return;
  emit('update:modelValue', String(value));
}
</script>

<template>
  <RadioGroupRoot
    :id="groupId"
    class="ui-radio-group"
    :class="`ui-radio-group--${orientation}`"
    :model-value="modelValue"
    :disabled="disabled"
    :orientation="orientation"
    :name="name"
    :required="required"
    :aria-describedby="describedBy"
    @update:model-value="onUpdate"
  >
    <label v-for="option in options" :key="option.value" class="ui-radio">
      <RadioGroupItem
        class="ui-radio__control"
        :value="option.value"
        :disabled="option.disabled"
        :id="`${groupId}-${option.value}`"
      >
        <RadioGroupIndicator class="ui-radio__indicator" />
      </RadioGroupItem>
      <span class="ui-radio__label">
        <span class="ui-radio__title">{{ option.label }}</span>
        <span v-if="option.description" class="ui-radio__description">{{ option.description }}</span>
      </span>
    </label>
  </RadioGroupRoot>
</template>

<style scoped>
.ui-radio-group {
  display: flex;
  gap: var(--space-3);
}

.ui-radio-group--vertical {
  flex-direction: column;
}

.ui-radio-group--horizontal {
  flex-direction: row;
  flex-wrap: wrap;
  gap: var(--space-4);
}

.ui-radio {
  display: inline-flex;
  align-items: flex-start;
  gap: var(--space-2);
  cursor: pointer;
}

.ui-radio__control {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  margin-top: 1px;
  background-color: var(--input-bg);
  border: 1px solid var(--input-border);
  border-radius: var(--radius-full);
  cursor: pointer;
  transition: border-color var(--motion-duration-fast) var(--motion-easing-standard);
}

.ui-radio__control[data-state='checked'] {
  border-color: var(--color-action-primary-border);
}

.ui-radio__control:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.ui-radio__control:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.ui-radio__indicator {
  width: 8px;
  height: 8px;
  border-radius: var(--radius-full);
  background-color: var(--color-action-primary-bg);
}

.ui-radio__label {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ui-radio__title {
  font-size: var(--font-size-sm);
  color: var(--color-text-primary);
}

.ui-radio__description {
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
}
</style>
