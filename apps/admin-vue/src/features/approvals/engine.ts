import type { FormValues } from '@/api/types';
import {
  CUSTOM_RULES,
  type Condition,
  type CustomRuleName,
  type FieldSchema,
  type FormSchema,
  type FormSection,
  type SchemaOption,
  type ValidationRule,
} from './schema';

/* ------------------------------------------------------------- conditions */

function looseEquals(actual: unknown, expected: unknown): boolean {
  if (typeof actual === 'boolean' || typeof expected === 'boolean') {
    return actual === expected;
  }
  return String(actual ?? '') === String(expected ?? '');
}

function isNumericComparable(value: unknown): boolean {
  if (typeof value === 'boolean' || value === undefined || value === null) return false;
  if (typeof value === 'string' && value.trim() === '') return false;
  return Number.isFinite(Number(value));
}

export function evaluateCondition(condition: Condition, values: FormValues): boolean {
  if ('all' in condition) {
    return condition.all.every((child) => evaluateCondition(child, values));
  }
  if ('any' in condition) {
    return condition.any.some((child) => evaluateCondition(child, values));
  }

  const actual = values[condition.field];
  switch (condition.operator) {
    case 'truthy':
      return Boolean(actual);
    case 'falsy':
      return !actual;
    case 'equals':
      return looseEquals(actual, condition.value);
    case 'notEquals':
      return !looseEquals(actual, condition.value);
    case 'in': {
      const list = Array.isArray(condition.value) ? condition.value : [];
      return list.some((candidate) => looseEquals(actual, candidate));
    }
    case 'notIn': {
      const list = Array.isArray(condition.value) ? condition.value : [];
      return !list.some((candidate) => looseEquals(actual, candidate));
    }
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte': {
      if (!isNumericComparable(actual) || !isNumericComparable(condition.value)) return false;
      const left = Number(actual);
      const right = Number(condition.value);
      if (condition.operator === 'gt') return left > right;
      if (condition.operator === 'gte') return left >= right;
      if (condition.operator === 'lt') return left < right;
      return left <= right;
    }
    default:
      return false;
  }
}

/* ---------------------------------------------------------------- fields */

export function getAllFields(schema: FormSchema): FieldSchema[] {
  return schema.sections.flatMap((section) => [...section.fields]);
}

export function isFieldVisible(field: FieldSchema, values: FormValues): boolean {
  return !field.visibleWhen || evaluateCondition(field.visibleWhen, values);
}

export function isFieldRequired(field: FieldSchema, values: FormValues): boolean {
  if (field.required) return true;
  return field.requiredWhen ? evaluateCondition(field.requiredWhen, values) : false;
}

export function isFieldDisabled(field: FieldSchema, values: FormValues): boolean {
  return field.disabledWhen ? evaluateCondition(field.disabledWhen, values) : false;
}

export function resolveFieldOptions(field: FieldSchema, values: FormValues): readonly SchemaOption[] {
  if (field.optionsBy) {
    const dependency = values[field.optionsBy.field];
    if (typeof dependency !== 'string') return [];
    return field.optionsBy.map[dependency] ?? [];
  }
  return field.options ?? [];
}

export function getVisibleFields(schema: FormSchema, values: FormValues): FieldSchema[] {
  return getAllFields(schema).filter((field) => isFieldVisible(field, values));
}

export interface VisibleSection {
  section: FormSection;
  fields: FieldSchema[];
}

export function getVisibleSections(schema: FormSchema, values: FormValues): VisibleSection[] {
  const result: VisibleSection[] = [];
  for (const section of schema.sections) {
    const fields = section.fields.filter((field) => isFieldVisible(field, values));
    if (fields.length > 0) result.push({ section, fields });
  }
  return result;
}

export function getDefaultValues(schema: FormSchema): FormValues {
  const values: FormValues = {};
  for (const field of getAllFields(schema)) {
    if (field.defaultValue !== undefined) {
      values[field.name] = field.defaultValue;
    } else {
      values[field.name] = field.type === 'checkbox' ? false : '';
    }
  }
  return values;
}

/* ------------------------------------------------------------ validation */

export interface ValidationIssue {
  field: string;
  rule: ValidationRule['type'] | 'number';
  messageKey: string;
  params?: Record<string, unknown>;
}

export interface FormValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  errorsByField: Record<string, ValidationIssue[]>;
}

function isEmptyValue(field: FieldSchema, value: FormValues[string] | undefined): boolean {
  if (field.type === 'checkbox') return value !== true;
  return value === undefined || value === null || String(value).trim() === '';
}

function issue(
  field: FieldSchema,
  rule: ValidationIssue['rule'],
  messageKey: string,
  params?: Record<string, unknown>,
): ValidationIssue {
  return params ? { field: field.name, rule, messageKey, params } : { field: field.name, rule, messageKey };
}

export function validateField(
  field: FieldSchema,
  values: FormValues,
  customRules: Readonly<Record<string, { messageKey: string; params?: (values: FormValues, field: FieldSchema) => Record<string, unknown>; test: (value: string, values: FormValues) => boolean }>> = CUSTOM_RULES,
): ValidationIssue[] {
  if (!isFieldVisible(field, values)) return [];

  const issues: ValidationIssue[] = [];
  const raw = values[field.name];
  const required = isFieldRequired(field, values);

  if (isEmptyValue(field, raw)) {
    if (required) {
      const mustBeTrueKey = field.type === 'checkbox' ? 'schema.errors.mustBeTrue' : 'schema.errors.required';
      issues.push(issue(field, 'required', mustBeTrueKey));
    }
    return issues;
  }

  const text = typeof raw === 'boolean' ? String(raw) : String(raw ?? '').trim();
  let numericValue: number | null = null;

  if (field.type === 'number') {
    numericValue = Number(text);
    if (!Number.isFinite(numericValue)) {
      issues.push(issue(field, 'number', 'schema.errors.number'));
      return issues;
    }
  }

  for (const rule of field.rules ?? []) {
    if (rule.type === 'required') continue;

    switch (rule.type) {
      case 'minLength':
        if (text.length < rule.value) {
          issues.push(issue(field, 'minLength', rule.messageKey ?? 'schema.errors.minLength', { min: rule.value }));
        }
        break;
      case 'maxLength':
        if (text.length > rule.value) {
          issues.push(issue(field, 'maxLength', rule.messageKey ?? 'schema.errors.maxLength', { max: rule.value }));
        }
        break;
      case 'pattern':
        if (!new RegExp(rule.value).test(text)) {
          issues.push(issue(field, 'pattern', rule.messageKey ?? 'schema.errors.pattern'));
        }
        break;
      case 'min':
        if (field.type === 'number' && numericValue !== null && numericValue < rule.value) {
          issues.push(issue(field, 'min', rule.messageKey ?? 'schema.errors.min', { min: rule.value }));
        }
        break;
      case 'max':
        if (field.type === 'number' && numericValue !== null && numericValue > rule.value) {
          issues.push(issue(field, 'max', rule.messageKey ?? 'schema.errors.max', { max: rule.value }));
        }
        break;
      case 'integer':
        if (field.type === 'number' && numericValue !== null && !Number.isInteger(numericValue)) {
          issues.push(issue(field, 'integer', rule.messageKey ?? 'schema.errors.integer'));
        }
        break;
      case 'mustBeTrue':
        if (raw !== true) {
          issues.push(issue(field, 'mustBeTrue', rule.messageKey ?? 'schema.errors.mustBeTrue'));
        }
        break;
      case 'custom': {
        const definition = customRules[rule.name as CustomRuleName];
        if (!definition) break;
        if (!definition.test(text, values)) {
          issues.push(
            issue(field, 'custom', rule.messageKey ?? definition.messageKey, definition.params?.(values, field)),
          );
        }
        break;
      }
      default:
        break;
    }
  }

  return issues;
}

export function validateForm(
  schema: FormSchema,
  values: FormValues,
  customRules = CUSTOM_RULES,
): FormValidationResult {
  const issues: ValidationIssue[] = [];
  const errorsByField: Record<string, ValidationIssue[]> = {};

  for (const field of getAllFields(schema)) {
    const fieldIssues = validateField(field, values, customRules);
    if (fieldIssues.length === 0) continue;
    errorsByField[field.name] = fieldIssues;
    issues.push(...fieldIssues);
  }

  return { valid: issues.length === 0, issues, errorsByField };
}

/* ------------------------------------------------------------ dependency */

/**
 * Clears a dependent select value when it is no longer offered by its
 * `optionsBy` source (e.g. department changes and the cost center no longer fits).
 */
export function reconcileDependencies(schema: FormSchema, values: FormValues): FormValues {
  let changed = false;
  const next: FormValues = { ...values };

  for (const field of getAllFields(schema)) {
    if (!field.optionsBy) continue;
    if (!isFieldVisible(field, next) || isFieldDisabled(field, next)) continue;
    const current = next[field.name];
    if (typeof current !== 'string' || current === '') continue;
    const options = resolveFieldOptions(field, next);
    if (!options.some((option) => option.value === current)) {
      next[field.name] = '';
      changed = true;
    }
  }

  return changed ? next : values;
}

/* --------------------------------------------------------------- payload */

export function toPayload(schema: FormSchema, values: FormValues): Record<string, string | number | boolean> {
  const payload: Record<string, string | number | boolean> = {};
  for (const field of getVisibleFields(schema, values)) {
    const value = values[field.name];
    if (field.type === 'checkbox') {
      payload[field.name] = value === true;
      continue;
    }
    const text = typeof value === 'string' ? value.trim() : value === undefined ? '' : String(value);
    if (text === '') continue;
    payload[field.name] = field.type === 'number' ? Number(text) : text;
  }
  return payload;
}

/* ---------------------------------------------------------------- summary */

export interface CompletionStats {
  totalRequired: number;
  completedRequired: number;
  visibleCount: number;
  filledCount: number;
}

export function getCompletionStats(schema: FormSchema, values: FormValues): CompletionStats {
  const visible = getVisibleFields(schema, values);
  let totalRequired = 0;
  let completedRequired = 0;
  let filledCount = 0;

  for (const field of visible) {
    const raw = values[field.name];
    const filled = !isEmptyValue(field, raw);
    if (filled) filledCount += 1;
    if (isFieldRequired(field, values)) {
      totalRequired += 1;
      if (filled) completedRequired += 1;
    }
  }

  return { totalRequired, completedRequired, visibleCount: visible.length, filledCount };
}

/** Resolves the display text for a field value, preferring the option label key. */
export function getOptionLabelKey(field: FieldSchema, values: FormValues): string | null {
  const raw = values[field.name];
  if (typeof raw !== 'string' || raw === '') return null;
  return resolveFieldOptions(field, values).find((option) => option.value === raw)?.labelKey ?? null;
}
