<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { useFieldContext } from '../composables/field';
import type { Size } from '../types';

const props = withDefaults(
  defineProps<{
    modelValue?: string | number | null;
    type?: 'text' | 'email' | 'password' | 'search' | 'number' | 'tel' | 'url';
    size?: Size;
    placeholder?: string;
    disabled?: boolean;
    readonly?: boolean;
    invalid?: boolean;
    id?: string;
    name?: string;
    autocomplete?: string;
    maxlength?: number;
    min?: number | string;
    max?: number | string;
    step?: number | string;
    inputmode?: 'none' | 'text' | 'tel' | 'url' | 'email' | 'numeric' | 'decimal' | 'search';
    ariaDescribedby?: string;
  }>(),
  {
    type: 'text',
    size: 'md',
    disabled: false,
    readonly: false,
    invalid: false,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
  blur: [event: FocusEvent];
  focus: [event: FocusEvent];
  keydown: [event: KeyboardEvent];
}>();

const field = useFieldContext();
const fallbackId = useId();
const inputRef = ref<HTMLInputElement | null>(null);

const inputId = computed(() => props.id ?? field?.inputId.value ?? `ui-input-${fallbackId}`);
const describedBy = computed(() => props.ariaDescribedby ?? field?.describedBy.value);
const isInvalid = computed(() => props.invalid || field?.invalid.value || false);

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).value);
}

defineExpose({
  focus: () => inputRef.value?.focus(),
  inputRef,
});
</script>

<template>
  <div
    class="ui-input"
    :class="[
      `ui-input--${size}`,
      {
        'is-invalid': isInvalid,
        'is-disabled': disabled,
        'has-prefix': $slots.prefix,
        'has-suffix': $slots.suffix,
      },
    ]"
  >
    <span v-if="$slots.prefix" class="ui-input__affix" aria-hidden="true"><slot name="prefix" /></span>
    <input
      ref="inputRef"
      class="ui-input__control"
      :id="inputId"
      :type="type"
      :value="modelValue ?? ''"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="readonly"
      :name="name"
      :autocomplete="autocomplete"
      :maxlength="maxlength"
      :min="min"
      :max="max"
      :step="step"
      :inputmode="inputmode"
      :aria-invalid="isInvalid || undefined"
      :aria-describedby="describedBy"
      @input="onInput"
      @blur="emit('blur', $event)"
      @focus="emit('focus', $event)"
      @keydown="emit('keydown', $event)"
    />
    <span v-if="$slots.suffix" class="ui-input__affix" aria-hidden="true"><slot name="suffix" /></span>
  </div>
</template>

<style scoped>
.ui-input {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  background-color: var(--input-bg);
  border: 1px solid var(--input-border);
  border-radius: var(--input-radius);
  color: var(--input-text);
  transition:
    border-color var(--motion-duration-fast) var(--motion-easing-standard),
    box-shadow var(--motion-duration-fast) var(--motion-easing-standard);
}

.ui-input--sm {
  height: var(--input-height-sm);
  padding-inline: var(--space-2);
  font-size: var(--font-size-sm);
}

.ui-input--md {
  height: var(--input-height-md);
  padding-inline: var(--input-padding-x);
  font-size: var(--input-font-size);
}

.ui-input--lg {
  height: var(--input-height-lg);
  padding-inline: var(--space-4);
  font-size: var(--font-size-lg);
}

.ui-input:hover:not(.is-disabled):not(.is-invalid) {
  border-color: var(--input-border-hover);
}

.ui-input:focus-within {
  border-color: var(--input-border-focus);
  box-shadow: 0 0 0 var(--focus-width) color-mix(in srgb, var(--focus-ring) 35%, transparent);
}

.ui-input.is-invalid {
  border-color: var(--input-border-error);
}

.ui-input.is-invalid:focus-within {
  box-shadow: 0 0 0 var(--focus-width) color-mix(in srgb, var(--input-border-error) 35%, transparent);
}

.ui-input.is-disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.ui-input__control {
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
}

.ui-input__control::placeholder {
  color: var(--input-placeholder);
}

.ui-input__control:disabled {
  cursor: not-allowed;
}

.ui-input__affix {
  display: inline-flex;
  align-items: center;
  color: var(--color-text-tertiary);
  flex: 0 0 auto;
}
</style>
