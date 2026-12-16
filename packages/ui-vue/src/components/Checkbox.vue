<script setup lang="ts">
import { computed, useId } from 'vue';
import { CheckboxIndicator, CheckboxRoot } from 'reka-ui';
import { useFieldContext } from '../composables/field';

const props = withDefaults(
  defineProps<{
    modelValue?: boolean | 'indeterminate';
    label?: string;
    description?: string;
    disabled?: boolean;
    id?: string;
    name?: string;
    value?: string;
    required?: boolean;
    ariaDescribedby?: string;
  }>(),
  { modelValue: false, disabled: false },
);

const emit = defineEmits<{ 'update:modelValue': [value: boolean | 'indeterminate'] }>();

const field = useFieldContext();
const fallbackId = useId();

const inputId = computed(() => props.id ?? field?.inputId.value ?? `ui-checkbox-${fallbackId}`);
const describedBy = computed(() => props.ariaDescribedby ?? field?.describedBy.value);

function onUpdate(value: boolean | 'indeterminate') {
  emit('update:modelValue', value);
}
</script>

<template>
  <div class="ui-checkbox">
    <CheckboxRoot
      :id="inputId"
      class="ui-checkbox__control"
      :model-value="modelValue"
      :disabled="disabled"
      :name="name"
      :value="value"
      :required="required"
      :aria-describedby="describedBy"
      @update:model-value="onUpdate"
    >
      <CheckboxIndicator class="ui-checkbox__indicator" aria-hidden="true">
        {{ modelValue === 'indeterminate' ? '−' : '✓' }}
      </CheckboxIndicator>
    </CheckboxRoot>

    <label v-if="label || description" class="ui-checkbox__label" :for="inputId">
      <span v-if="label" class="ui-checkbox__title">{{ label }}</span>
      <span v-if="description" class="ui-checkbox__description">{{ description }}</span>
    </label>
  </div>
</template>

<style scoped>
.ui-checkbox {
  display: inline-flex;
  align-items: flex-start;
  gap: var(--space-2);
}

.ui-checkbox__control {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  margin-top: 1px;
  background-color: var(--input-bg);
  border: 1px solid var(--input-border);
  border-radius: var(--radius-sm);
  color: var(--color-text-on-brand);
  cursor: pointer;
  transition:
    background-color var(--motion-duration-fast) var(--motion-easing-standard),
    border-color var(--motion-duration-fast) var(--motion-easing-standard);
}

.ui-checkbox__control[data-state='checked'],
.ui-checkbox__control[data-state='indeterminate'] {
  background-color: var(--color-action-primary-bg);
  border-color: var(--color-action-primary-border);
}

.ui-checkbox__control:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.ui-checkbox__control:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.ui-checkbox__indicator {
  font-size: 11px;
  line-height: 1;
}

.ui-checkbox__label {
  display: flex;
  flex-direction: column;
  gap: 2px;
  cursor: pointer;
}

.ui-checkbox__title {
  font-size: var(--font-size-sm);
  color: var(--color-text-primary);
}

.ui-checkbox__description {
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
}
</style>
