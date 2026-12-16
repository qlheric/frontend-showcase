<script setup lang="ts">
import { computed, useId } from 'vue';
import { provideField } from '../composables/field';

const props = withDefaults(
  defineProps<{
    label?: string;
    hint?: string;
    error?: string;
    required?: boolean;
    id?: string;
    labelHidden?: boolean;
  }>(),
  { required: false, labelHidden: false },
);

const fallbackId = useId();
const inputId = computed(() => props.id ?? `ui-field-${fallbackId}`);
const hintId = computed(() => (props.hint ? `${inputId.value}-hint` : undefined));
const errorId = computed(() => (props.error ? `${inputId.value}-error` : undefined));
const labelId = computed(() => (props.label ? `${inputId.value}-label` : undefined));
const describedBy = computed(
  () => [errorId.value, hintId.value].filter(Boolean).join(' ') || undefined,
);

provideField({
  inputId,
  labelId,
  describedBy,
  invalid: computed(() => Boolean(props.error)),
});
</script>

<template>
  <div class="ui-field" :class="{ 'is-invalid': error, 'is-required': required }">
    <label
      v-if="label"
      :id="labelId"
      class="ui-field__label"
      :class="{ 'is-hidden': labelHidden }"
      :for="inputId"
    >
      {{ label }}
      <span v-if="required" class="ui-field__required" aria-hidden="true">*</span>
    </label>

    <slot />

    <p v-if="error" :id="errorId" class="ui-field__error" role="alert">{{ error }}</p>
    <p v-if="hint" :id="hintId" class="ui-field__hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
.ui-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.ui-field__label {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-secondary);
}

.ui-field__label.is-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}

.ui-field__required {
  color: var(--color-text-danger);
  margin-inline-start: 2px;
}

.ui-field__hint {
  margin: 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
}

.ui-field__error {
  margin: 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-danger);
}
</style>
