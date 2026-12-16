import type { FormValue, FormValues } from '@/api/types';
import { DEPARTMENTS, REQUEST_TYPES, CURRENCIES } from '@/api/types';

/* ------------------------------------------------------------------ types */

export type ConditionOperator =
  | 'equals'
  | 'notEquals'
  | 'in'
  | 'notIn'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'truthy'
  | 'falsy';

export type ConditionValue = FormValue | number;

export type Condition =
  | { field: string; operator: ConditionOperator; value?: ConditionValue | readonly string[] }
  | { all: readonly Condition[] }
  | { any: readonly Condition[] };

export type ValidationRule =
  | { type: 'required'; messageKey?: string }
  | { type: 'minLength'; value: number; messageKey?: string }
  | { type: 'maxLength'; value: number; messageKey?: string }
  | { type: 'pattern'; value: string; messageKey?: string }
  | { type: 'min'; value: number; messageKey?: string }
  | { type: 'max'; value: number; messageKey?: string }
  | { type: 'integer'; messageKey?: string }
  | { type: 'mustBeTrue'; messageKey?: string }
  | { type: 'custom'; name: CustomRuleName; messageKey?: string };

export type FieldType = 'text' | 'number' | 'textarea' | 'select' | 'radio' | 'checkbox';

export interface SchemaOption {
  value: string;
  labelKey: string;
  descriptionKey?: string;
}

export interface FieldSchema {
  name: string;
  type: FieldType;
  labelKey: string;
  hintKey?: string;
  placeholderKey?: string;
  descriptionKey?: string;
  /** Required whenever the field is visible. */
  required?: boolean;
  /** Additional conditional requirement; evaluated against the whole form. */
  requiredWhen?: Condition;
  visibleWhen?: Condition;
  disabledWhen?: Condition;
  colSpan?: 1 | 2;
  defaultValue?: FormValue;
  rules?: readonly ValidationRule[];
  options?: readonly SchemaOption[];
  /** Dependent options resolved from another field's current value. */
  optionsBy?: { field: string; map: Readonly<Record<string, readonly SchemaOption[]>> };
  orientation?: 'horizontal' | 'vertical';
  min?: number;
  max?: number;
  step?: number;
  maxLength?: number;
}

export interface FormSection {
  id: string;
  titleKey: string;
  descriptionKey?: string;
  fields: readonly FieldSchema[];
}

export interface FormSchema {
  id: string;
  version: string;
  sections: readonly FormSection[];
}

/* ----------------------------------------------------------- custom rules */

export const STANDARD_URGENCY_AMOUNT_LIMIT = 50_000;
export const HIGH_URGENCY_AMOUNT_LIMIT = 500_000;
export const BUDGET_CODE_REQUIRED_FROM = 10_000;

export const DEPARTMENT_BUDGET_PREFIX: Readonly<Record<string, string>> = {
  engineering: 'ENG',
  design: 'DES',
  marketing: 'MKT',
  sales: 'SLS',
  operations: 'OPS',
  finance: 'FIN',
};

export type CustomRuleName = 'amountWithinUrgencyLimit' | 'budgetCodeMatchesDepartment';

export interface CustomRuleDefinition {
  messageKey: string;
  params?: (values: FormValues, field: FieldSchema) => Record<string, unknown>;
  test: (value: string, values: FormValues) => boolean;
}

export const CUSTOM_RULES: Record<CustomRuleName, CustomRuleDefinition> = {
  amountWithinUrgencyLimit: {
    messageKey: 'schema.errors.custom.amountWithinUrgencyLimit',
    params: (values) => ({
      limit:
        values.urgency === 'high' ? HIGH_URGENCY_AMOUNT_LIMIT : STANDARD_URGENCY_AMOUNT_LIMIT,
      urgency: String(values.urgency ?? 'normal'),
    }),
    test: (value, values) => {
      const amount = Number(value);
      if (!Number.isFinite(amount)) return true;
      const limit =
        values.urgency === 'high' ? HIGH_URGENCY_AMOUNT_LIMIT : STANDARD_URGENCY_AMOUNT_LIMIT;
      return amount <= limit;
    },
  },
  budgetCodeMatchesDepartment: {
    messageKey: 'schema.errors.custom.budgetCodeMatchesDepartment',
    params: (values) => ({
      prefix: DEPARTMENT_BUDGET_PREFIX[String(values.department ?? '')] ?? '???',
    }),
    test: (value, values) => {
      const prefix = DEPARTMENT_BUDGET_PREFIX[String(values.department ?? '')];
      if (!prefix) return true;
      return value.toUpperCase().startsWith(`${prefix}-`);
    },
  },
};

/* --------------------------------------------------------------- the schema */

function translateOptions(prefix: string, values: readonly string[]): SchemaOption[] {
  return values.map((value) => ({ value, labelKey: `${prefix}.${value}` }));
}

const COST_CENTER_OPTIONS: Record<string, SchemaOption[]> = {
  engineering: translateOptions('schema.options.costCenter', [
    'ENG_PLATFORM',
    'ENG_DATA',
    'ENG_SECURITY',
  ]),
  design: translateOptions('schema.options.costCenter', ['DES_CORE', 'DES_RESEARCH']),
  marketing: translateOptions('schema.options.costCenter', ['MKT_BRAND', 'MKT_GROWTH']),
  sales: translateOptions('schema.options.costCenter', ['SLS_ENTERPRISE', 'SLS_SMB']),
  operations: translateOptions('schema.options.costCenter', ['OPS_FULFILL', 'OPS_SUPPORT']),
  finance: translateOptions('schema.options.costCenter', ['FIN_CONTROL', 'FIN_TAX']),
};

export const APPROVAL_SCHEMA: FormSchema = {
  id: 'approval-request',
  version: '1.0.0',
  sections: [
    {
      id: 'basic',
      titleKey: 'schema.sections.basic.title',
      descriptionKey: 'schema.sections.basic.description',
      fields: [
        {
          name: 'requestTitle',
          type: 'text',
          labelKey: 'schema.fields.requestTitle.label',
          placeholderKey: 'schema.fields.requestTitle.placeholder',
          hintKey: 'schema.fields.requestTitle.hint',
          colSpan: 2,
          required: true,
          defaultValue: '',
          maxLength: 60,
          rules: [
            { type: 'required' },
            { type: 'minLength', value: 4 },
            { type: 'maxLength', value: 60 },
          ],
        },
        {
          name: 'requestType',
          type: 'radio',
          labelKey: 'schema.fields.requestType.label',
          colSpan: 2,
          orientation: 'horizontal',
          required: true,
          defaultValue: 'purchase',
          options: translateOptions('schema.options.requestType', REQUEST_TYPES),
        },
        {
          name: 'department',
          type: 'select',
          labelKey: 'schema.fields.department.label',
          required: true,
          defaultValue: 'engineering',
          options: translateOptions('approvals.department', DEPARTMENTS),
        },
        {
          name: 'costCenter',
          type: 'select',
          labelKey: 'schema.fields.costCenter.label',
          placeholderKey: 'schema.fields.costCenter.placeholder',
          hintKey: 'schema.fields.costCenter.hint',
          required: true,
          defaultValue: 'ENG_PLATFORM',
          optionsBy: { field: 'department', map: COST_CENTER_OPTIONS },
        },
        {
          name: 'urgency',
          type: 'radio',
          labelKey: 'schema.fields.urgency.label',
          colSpan: 2,
          orientation: 'horizontal',
          required: true,
          defaultValue: 'normal',
          options: translateOptions('schema.options.urgency', ['low', 'normal', 'high']),
        },
      ],
    },
    {
      id: 'details',
      titleKey: 'schema.sections.details.title',
      descriptionKey: 'schema.sections.details.description',
      fields: [
        {
          name: 'vendor',
          type: 'text',
          labelKey: 'schema.fields.vendor.label',
          placeholderKey: 'schema.fields.vendor.placeholder',
          colSpan: 2,
          required: true,
          visibleWhen: { field: 'requestType', operator: 'in', value: ['purchase', 'software'] },
          rules: [
            { type: 'required' },
            { type: 'minLength', value: 2 },
          ],
        },
        {
          name: 'amount',
          type: 'number',
          labelKey: 'schema.fields.amount.label',
          placeholderKey: 'schema.fields.amount.placeholder',
          hintKey: 'schema.fields.amount.hint',
          required: true,
          step: 0.01,
          min: 1,
          max: HIGH_URGENCY_AMOUNT_LIMIT,
          rules: [
            { type: 'required' },
            { type: 'min', value: 1 },
            { type: 'max', value: HIGH_URGENCY_AMOUNT_LIMIT },
            { type: 'custom', name: 'amountWithinUrgencyLimit' },
          ],
        },
        {
          name: 'currency',
          type: 'select',
          labelKey: 'schema.fields.currency.label',
          required: true,
          defaultValue: 'CNY',
          options: translateOptions('schema.options.currency', CURRENCIES),
        },
        {
          name: 'budgetCode',
          type: 'text',
          labelKey: 'schema.fields.budgetCode.label',
          placeholderKey: 'schema.fields.budgetCode.placeholder',
          hintKey: 'schema.fields.budgetCode.hint',
          visibleWhen: { field: 'requestType', operator: 'in', value: ['purchase', 'software'] },
          requiredWhen: {
            field: 'amount',
            operator: 'gte',
            value: BUDGET_CODE_REQUIRED_FROM,
          },
          maxLength: 8,
          rules: [
            {
              type: 'pattern',
              value: '^[A-Z]{3}-\\d{4}$',
              messageKey: 'schema.errors.budgetCodePattern',
            },
            { type: 'custom', name: 'budgetCodeMatchesDepartment' },
          ],
        },
        {
          name: 'travelDestination',
          type: 'text',
          labelKey: 'schema.fields.travelDestination.label',
          placeholderKey: 'schema.fields.travelDestination.placeholder',
          visibleWhen: { field: 'requestType', operator: 'equals', value: 'travel' },
          required: true,
          rules: [
            { type: 'required' },
            { type: 'minLength', value: 2 },
          ],
        },
        {
          name: 'travelDays',
          type: 'number',
          labelKey: 'schema.fields.travelDays.label',
          placeholderKey: 'schema.fields.travelDays.placeholder',
          visibleWhen: { field: 'requestType', operator: 'equals', value: 'travel' },
          required: true,
          min: 1,
          max: 30,
          step: 1,
          rules: [
            { type: 'required' },
            { type: 'integer' },
            { type: 'min', value: 1 },
            { type: 'max', value: 30 },
          ],
        },
        {
          name: 'hasReceipts',
          type: 'checkbox',
          labelKey: 'schema.fields.hasReceipts.label',
          descriptionKey: 'schema.fields.hasReceipts.description',
          colSpan: 2,
          visibleWhen: { field: 'requestType', operator: 'in', value: ['reimbursement', 'purchase'] },
          required: true,
          defaultValue: false,
        },
      ],
    },
    {
      id: 'justification',
      titleKey: 'schema.sections.justification.title',
      descriptionKey: 'schema.sections.justification.description',
      fields: [
        {
          name: 'justification',
          type: 'textarea',
          labelKey: 'schema.fields.justification.label',
          placeholderKey: 'schema.fields.justification.placeholder',
          hintKey: 'schema.fields.justification.hint',
          colSpan: 2,
          requiredWhen: {
            any: [
              { field: 'urgency', operator: 'equals', value: 'high' },
              { field: 'amount', operator: 'gt', value: 20_000 },
            ],
          },
          rules: [
            { type: 'minLength', value: 10 },
            { type: 'maxLength', value: 400 },
          ],
        },
        {
          name: 'complianceAck',
          type: 'checkbox',
          labelKey: 'schema.fields.complianceAck.label',
          descriptionKey: 'schema.fields.complianceAck.description',
          colSpan: 2,
          required: true,
          defaultValue: false,
        },
        {
          name: 'notifyStakeholders',
          type: 'checkbox',
          labelKey: 'schema.fields.notifyStakeholders.label',
          descriptionKey: 'schema.fields.notifyStakeholders.description',
          colSpan: 2,
          defaultValue: false,
        },
      ],
    },
  ],
};
