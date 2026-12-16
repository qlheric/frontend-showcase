<script setup lang="ts">
import { computed, useId } from 'vue';
import {
  SelectContent,
  SelectIcon,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectPortal,
  SelectRoot,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} from 'reka-ui';
import { useFieldContext } from '../composables/field';
import { uiLabels } from '../labels';
import type { SelectOption, Size } from '../types';

const props = withDefaults(
  defineProps<{
    modelValue?: string | null;
    options: SelectOption[];
    placeholder?: string;
    size?: Size;
    disabled?: boolean;
    invalid?: boolean;
    id?: string;
    name?: string;
    required?: boolean;
    ariaLabel?: string;
    ariaLabelledby?: string;
    ariaDescribedby?: string;
  }>(),
  { size: 'md', disabled: false, invalid: false },
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const field = useFieldContext();
const fallbackId = useId();

const triggerId = computed(() => props.id ?? field?.inputId.value ?? `ui-select-${fallbackId}`);
const describedBy = computed(() => props.ariaDescribedby ?? field?.describedBy.value);
const labelledBy = computed(() => props.ariaLabelledby ?? field?.labelId.value);
const isInvalid = computed(() => props.invalid || field?.invalid.value || false);

// Reka's `SelectValue` resolves the label from mounted items, and items only
// mount inside the portal once the list is open. Render the label from the
// `options` prop instead so the trigger is correct while closed.
const selectedOption = computed(() =>
  props.options.find((option) => option.value === props.modelValue),
);
const resolvedPlaceholder = computed(() => props.placeholder ?? uiLabels.selectPlaceholder);
const displayLabel = computed(() => selectedOption.value?.label ?? resolvedPlaceholder.value);

function onUpdate(value: unknown) {
  if (value === undefined || value === null) return;
  emit('update:modelValue', String(value));
}
</script>

<template>
  <SelectRoot
    :model-value="modelValue ?? undefined"
    :disabled="disabled"
    :name="name"
    :required="required"
    @update:model-value="onUpdate"
  >
    <SelectTrigger
      :id="triggerId"
      class="ui-select__trigger"
      :class="[`ui-select--${size}`, { 'is-invalid': isInvalid }]"
      :aria-label="ariaLabel"
      :aria-labelledby="labelledBy"
      :aria-describedby="describedBy"
      :aria-invalid="isInvalid || undefined"
    >
      <SelectValue :placeholder="resolvedPlaceholder" class="ui-select__value">
        <template #default>
          <span :class="{ 'is-placeholder': !selectedOption }">{{ displayLabel }}</span>
        </template>
      </SelectValue>
      <SelectIcon class="ui-select__icon" aria-hidden="true">▾</SelectIcon>
    </SelectTrigger>

    <SelectPortal>
      <SelectContent class="ui-select__content" position="popper" :side-offset="6">
        <SelectViewport class="ui-select__viewport">
          <SelectItem
            v-for="option in options"
            :key="option.value"
            class="ui-select__item"
            :value="option.value"
            :disabled="option.disabled"
          >
            <SelectItemText>{{ option.label }}</SelectItemText>
            <SelectItemIndicator class="ui-select__indicator" aria-hidden="true">✓</SelectItemIndicator>
          </SelectItem>
        </SelectViewport>
      </SelectContent>
    </SelectPortal>
  </SelectRoot>
</template>

<style scoped>
.ui-select__trigger {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  width: 100%;
  background-color: var(--input-bg);
  border: 1px solid var(--input-border);
  border-radius: var(--input-radius);
  color: var(--input-text);
  font-size: var(--input-font-size);
  cursor: pointer;
  transition: border-color var(--motion-duration-fast) var(--motion-easing-standard);
}

.ui-select--sm {
  height: var(--input-height-sm);
  padding-inline: var(--space-2);
  font-size: var(--font-size-sm);
}

.ui-select--md {
  height: var(--input-height-md);
  padding-inline: var(--input-padding-x);
}

.ui-select--lg {
  height: var(--input-height-lg);
  padding-inline: var(--space-4);
  font-size: var(--font-size-lg);
}

.ui-select__trigger:hover:not(:disabled) {
  border-color: var(--input-border-hover);
}

.ui-select__trigger:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.ui-select__trigger.is-invalid {
  border-color: var(--input-border-error);
}

.ui-select__trigger:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.ui-select__icon {
  color: var(--color-text-tertiary);
  font-size: 0.85em;
}

.ui-select__value {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-select__value .is-placeholder {
  color: var(--color-text-tertiary);
}

.ui-select__content {
  z-index: var(--z-dropdown);
  min-width: var(--reka-select-trigger-width, 160px);
  max-height: min(320px, var(--reka-select-content-available-height, 320px));
  background-color: var(--color-bg-raised);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  overflow: hidden;
}

.ui-select__viewport {
  padding: var(--space-1);
  overflow-y: auto;
}

.ui-select__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  font-size: var(--font-size-sm);
  color: var(--color-text-primary);
  cursor: pointer;
  user-select: none;
  outline: none;
}

.ui-select__item[data-highlighted] {
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
}

.ui-select__item[data-disabled] {
  opacity: 0.5;
  cursor: not-allowed;
}

.ui-select__indicator {
  color: var(--color-text-brand);
}
</style>
