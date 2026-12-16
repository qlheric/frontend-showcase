<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  UiCheckbox,
  UiField,
  UiInput,
  UiRadioGroup,
  UiSelect,
  type RadioOption,
  type SelectOption,
} from '@showcase/ui-vue';
import type { FormValue, FormValues } from '@/api/types';
import {
  getVisibleFields,
  getVisibleSections,
  isFieldDisabled,
  isFieldRequired,
  reconcileDependencies,
  resolveFieldOptions,
  validateField,
  validateForm,
  type FormValidationResult,
  type ValidationIssue,
} from '@/features/approvals/engine';
import type { FieldSchema, FormSchema } from '@/features/approvals/schema';

const props = withDefaults(
  defineProps<{
    schema: FormSchema;
    modelValue: FormValues;
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{ 'update:modelValue': [value: FormValues] }>();

const { t } = useI18n();

const touched = ref<Record<string, boolean>>({});

const visibleSections = computed(() => getVisibleSections(props.schema, props.modelValue));

function inputId(field: FieldSchema): string {
  return `${props.schema.id}-field-${field.name}`;
}

function label(field: FieldSchema): string {
  return t(field.labelKey);
}

function hint(field: FieldSchema): string | undefined {
  return field.hintKey ? t(field.hintKey) : undefined;
}

function placeholder(field: FieldSchema): string | undefined {
  return field.placeholderKey ? t(field.placeholderKey) : undefined;
}

function description(field: FieldSchema): string | undefined {
  return field.descriptionKey ? t(field.descriptionKey) : undefined;
}

function required(field: FieldSchema): boolean {
  return isFieldRequired(field, props.modelValue);
}

function disabled(field: FieldSchema): boolean {
  return props.disabled || isFieldDisabled(field, props.modelValue);
}

function valueText(field: FieldSchema): string {
  const raw = props.modelValue[field.name];
  return typeof raw === 'string' ? raw : '';
}

function valueBool(field: FieldSchema): boolean {
  return props.modelValue[field.name] === true;
}

function issuesFor(field: FieldSchema): ValidationIssue[] {
  if (!touched.value[field.name]) return [];
  return validateField(field, props.modelValue);
}

function fieldError(field: FieldSchema): string | undefined {
  const first = issuesFor(field)[0];
  if (!first) return undefined;
  return t(first.messageKey, first.params ?? {});
}

function isInvalid(field: FieldSchema): boolean {
  return Boolean(touched.value[field.name]) && issuesFor(field).length > 0;
}

function describedBy(field: FieldSchema): string | undefined {
  const id = inputId(field);
  if (isInvalid(field)) return `${id}-error`;
  if (hint(field)) return `${id}-hint`;
  return undefined;
}

function selectOptions(field: FieldSchema): SelectOption[] {
  return resolveFieldOptions(field, props.modelValue).map((option) => ({
    value: option.value,
    label: t(option.labelKey),
  }));
}

function radioOptions(field: FieldSchema): RadioOption[] {
  return resolveFieldOptions(field, props.modelValue).map((option) => ({
    value: option.value,
    label: t(option.labelKey),
    description: option.descriptionKey ? t(option.descriptionKey) : undefined,
  }));
}

function touch(name: string): void {
  if (touched.value[name]) return;
  touched.value = { ...touched.value, [name]: true };
}

function touchAll(): void {
  const next: Record<string, boolean> = { ...touched.value };
  for (const field of getVisibleFields(props.schema, props.modelValue)) {
    next[field.name] = true;
  }
  touched.value = next;
}

function updateValue(field: FieldSchema, value: FormValue): void {
  const next: FormValues = { ...props.modelValue, [field.name]: value };
  const reconciled = reconcileDependencies(props.schema, next);
  emit('update:modelValue', reconciled);
  touch(field.name);
  // Clear the touched flag of any dependent field whose value was reconciled away.
  for (const name of Object.keys(props.modelValue)) {
    if (reconciled[name] !== next[name] && touched.value[name]) {
      const copy = { ...touched.value };
      delete copy[name];
      touched.value = copy;
    }
  }
}

function validateAll(): FormValidationResult {
  const result = validateForm(props.schema, props.modelValue);
  touchAll();
  return result;
}

function resetTouched(): void {
  touched.value = {};
}

defineExpose({ validateAll, touchAll, resetTouched });
</script>

<template>
  <div class="schema-form">
    <section
      v-for="(visible, sectionIndex) in visibleSections"
      :key="visible.section.id"
      class="schema-section"
      :aria-labelledby="`schema-section-${visible.section.id}`"
    >
      <header class="schema-section__head">
        <span class="schema-section__index mono" aria-hidden="true">
          {{ String(sectionIndex + 1).padStart(2, '0') }}
        </span>
        <div class="schema-section__text">
          <h3 :id="`schema-section-${visible.section.id}`" class="schema-section__title">
            {{ t(visible.section.titleKey) }}
          </h3>
          <p v-if="visible.section.descriptionKey" class="schema-section__desc">
            {{ t(visible.section.descriptionKey) }}
          </p>
        </div>
      </header>

      <div class="schema-grid">
        <div
          v-for="field in visible.fields"
          :key="field.name"
          class="schema-field"
          :class="{ 'is-wide': field.colSpan === 2 }"
        >
          <!-- Text / number -->
          <UiField
            v-if="field.type === 'text' || field.type === 'number'"
            :id="inputId(field)"
            :label="label(field)"
            :hint="hint(field)"
            :error="fieldError(field)"
            :required="required(field)"
          >
            <UiInput
              :id="inputId(field)"
              :type="field.type === 'number' ? 'number' : 'text'"
              :model-value="valueText(field)"
              :placeholder="placeholder(field)"
              :disabled="disabled(field)"
              :invalid="isInvalid(field)"
              :maxlength="field.maxLength"
              :min="field.min"
              :max="field.max"
              :step="field.step"
              @update:model-value="(value) => updateValue(field, value)"
              @blur="touch(field.name)"
            />
          </UiField>

          <!-- Textarea -->
          <UiField
            v-else-if="field.type === 'textarea'"
            :id="inputId(field)"
            :label="label(field)"
            :hint="hint(field)"
            :error="fieldError(field)"
            :required="required(field)"
          >
            <textarea
              :id="inputId(field)"
              class="schema-textarea"
              :class="{ 'is-invalid': isInvalid(field) }"
              rows="4"
              :value="valueText(field)"
              :placeholder="placeholder(field)"
              :disabled="disabled(field)"
              :maxlength="field.maxLength"
              :aria-invalid="isInvalid(field) || undefined"
              :aria-describedby="describedBy(field)"
              @input="updateValue(field, ($event.target as HTMLTextAreaElement).value)"
              @blur="touch(field.name)"
            />
          </UiField>

          <!-- Select -->
          <UiField
            v-else-if="field.type === 'select'"
            :id="inputId(field)"
            :label="label(field)"
            :hint="hint(field)"
            :error="fieldError(field)"
            :required="required(field)"
          >
            <UiSelect
              :id="inputId(field)"
              :model-value="valueText(field)"
              :options="selectOptions(field)"
              :placeholder="placeholder(field) ?? t('common.none')"
              :disabled="disabled(field)"
              :invalid="isInvalid(field)"
              @update:model-value="(value) => updateValue(field, value)"
            />
          </UiField>

          <!-- Radio group -->
          <UiField
            v-else-if="field.type === 'radio'"
            :label="label(field)"
            :hint="hint(field)"
            :error="fieldError(field)"
            :required="required(field)"
          >
            <UiRadioGroup
              :model-value="valueText(field)"
              :options="radioOptions(field)"
              :orientation="field.orientation ?? 'horizontal'"
              :disabled="disabled(field)"
              :aria-label="label(field)"
              @update:model-value="(value) => updateValue(field, value)"
            />
          </UiField>

          <!-- Checkbox -->
          <UiField v-else-if="field.type === 'checkbox'" :hint="hint(field)" :error="fieldError(field)">
            <UiCheckbox
              :model-value="valueBool(field)"
              :label="label(field)"
              :description="description(field)"
              :disabled="disabled(field)"
              @update:model-value="(value) => updateValue(field, value === true)"
            />
          </UiField>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.schema-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.schema-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-5);
  border: 1px solid var(--card-border);
  border-radius: var(--card-radius);
  background-color: var(--card-bg);
  box-shadow: var(--card-shadow);
}

.schema-section__head {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding-bottom: var(--space-3);
  border-bottom: 1px solid var(--color-border-subtle);
}

.schema-section__index {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 24px;
  padding: 0 var(--space-2);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-sunken);
  color: var(--color-text-brand);
  font-size: 11px;
  font-weight: var(--font-weight-semibold);
}

.schema-section__text {
  min-width: 0;
}

.schema-section__title {
  margin: 0;
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
}

.schema-section__desc {
  margin: 2px 0 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
}

.schema-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
}

.schema-field {
  min-width: 0;
}

.schema-field.is-wide {
  grid-column: 1 / -1;
}

.schema-textarea {
  display: block;
  width: 100%;
  min-height: 96px;
  padding: var(--space-2) var(--input-padding-x);
  border: 1px solid var(--input-border);
  border-radius: var(--input-radius);
  background-color: var(--input-bg);
  color: var(--input-text);
  font: inherit;
  font-size: var(--input-font-size);
  line-height: var(--font-line-height-normal);
  resize: vertical;
  transition:
    border-color var(--motion-duration-fast) var(--motion-easing-standard),
    box-shadow var(--motion-duration-fast) var(--motion-easing-standard);
}

.schema-textarea::placeholder {
  color: var(--input-placeholder);
}

.schema-textarea:hover:not(:disabled):not(.is-invalid) {
  border-color: var(--input-border-hover);
}

.schema-textarea:focus-visible,
.schema-textarea:focus {
  outline: none;
  border-color: var(--input-border-focus);
  box-shadow: 0 0 0 var(--focus-width) color-mix(in srgb, var(--focus-ring) 35%, transparent);
}

.schema-textarea.is-invalid {
  border-color: var(--input-border-error);
}

.schema-textarea.is-invalid:focus {
  box-shadow: 0 0 0 var(--focus-width) color-mix(in srgb, var(--input-border-error) 35%, transparent);
}

.schema-textarea:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

@media (max-width: 720px) {
  .schema-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .schema-field.is-wide {
    grid-column: auto;
  }
}
</style>
