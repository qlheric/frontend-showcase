import { describe, expect, it } from 'vitest';
import type { FormValues } from '@/api/types';
import {
  evaluateCondition,
  getAllFields,
  getCompletionStats,
  getDefaultValues,
  getOptionLabelKey,
  getVisibleFields,
  getVisibleSections,
  isFieldDisabled,
  isFieldRequired,
  isFieldVisible,
  reconcileDependencies,
  resolveFieldOptions,
  toPayload,
  validateField,
  validateForm,
} from './engine';
import {
  APPROVAL_SCHEMA,
  CUSTOM_RULES,
  HIGH_URGENCY_AMOUNT_LIMIT,
  STANDARD_URGENCY_AMOUNT_LIMIT,
  type Condition,
  type FieldSchema,
} from './schema';

function field(name: string): FieldSchema {
  const found = getAllFields(APPROVAL_SCHEMA).find((entry) => entry.name === name);
  if (!found) throw new Error(`Unknown field: ${name}`);
  return found;
}

function baseValues(overrides: FormValues = {}): FormValues {
  return {
    ...getDefaultValues(APPROVAL_SCHEMA),
    requestTitle: 'New laptops for design team',
    requestType: 'purchase',
    department: 'engineering',
    costCenter: 'ENG_PLATFORM',
    urgency: 'normal',
    vendor: 'Northwind Systems',
    amount: '12000',
    currency: 'CNY',
    budgetCode: 'ENG-2048',
    travelDestination: '',
    travelDays: '',
    hasReceipts: true,
    justification: 'Replacing aging laptops for the design team this quarter.',
    complianceAck: true,
    notifyStakeholders: false,
    ...overrides,
  };
}

describe('evaluateCondition', () => {
  const values: FormValues = {
    requestType: 'purchase',
    amount: '12000',
    urgency: 'normal',
    hasReceipts: true,
    justification: '',
  };

  it('evaluates equality, membership, truthiness, and numeric operators', () => {
    expect(evaluateCondition({ field: 'requestType', operator: 'equals', value: 'purchase' }, values)).toBe(true);
    expect(evaluateCondition({ field: 'requestType', operator: 'notEquals', value: 'travel' }, values)).toBe(true);
    expect(
      evaluateCondition({ field: 'requestType', operator: 'in', value: ['purchase', 'software'] }, values),
    ).toBe(true);
    expect(evaluateCondition({ field: 'requestType', operator: 'in', value: ['travel'] }, values)).toBe(false);
    expect(evaluateCondition({ field: 'requestType', operator: 'notIn', value: ['travel'] }, values)).toBe(true);
    expect(evaluateCondition({ field: 'hasReceipts', operator: 'truthy' }, values)).toBe(true);
    expect(evaluateCondition({ field: 'justification', operator: 'falsy' }, values)).toBe(true);
    expect(evaluateCondition({ field: 'amount', operator: 'gt', value: 10000 }, values)).toBe(true);
    expect(evaluateCondition({ field: 'amount', operator: 'gte', value: 12000 }, values)).toBe(true);
    expect(evaluateCondition({ field: 'amount', operator: 'lt', value: 12000 }, values)).toBe(false);
    expect(evaluateCondition({ field: 'amount', operator: 'lte', value: 12000 }, values)).toBe(true);
  });

  it('treats empty numeric values as non-comparable', () => {
    expect(evaluateCondition({ field: 'amount', operator: 'gt', value: 0 }, { amount: '' })).toBe(false);
    expect(evaluateCondition({ field: 'amount', operator: 'lt', value: 1 }, { amount: 'nope' })).toBe(false);
    expect(evaluateCondition({ field: 'flag', operator: 'gt', value: 0 }, { flag: true })).toBe(false);
  });

  it('composes all / any groups', () => {
    const condition: Condition = {
      any: [
        { field: 'urgency', operator: 'equals', value: 'high' },
        { field: 'amount', operator: 'gt', value: 20000 },
      ],
    };
    expect(evaluateCondition(condition, values)).toBe(false);
    expect(evaluateCondition(condition, { ...values, urgency: 'high' })).toBe(true);
    expect(evaluateCondition(condition, { ...values, amount: '25000' })).toBe(true);

    const all: Condition = {
      all: [
        { field: 'requestType', operator: 'in', value: ['purchase', 'software'] },
        { field: 'amount', operator: 'gte', value: 10000 },
      ],
    };
    expect(evaluateCondition(all, values)).toBe(true);
    expect(evaluateCondition(all, { ...values, requestType: 'travel' })).toBe(false);
  });
});

describe('schema visibility and dependencies', () => {
  it('shows type-specific fields only for matching request types', () => {
    const purchase = baseValues();
    expect(isFieldVisible(field('vendor'), purchase)).toBe(true);
    expect(isFieldVisible(field('budgetCode'), purchase)).toBe(true);
    expect(isFieldVisible(field('hasReceipts'), purchase)).toBe(true);
    expect(isFieldVisible(field('travelDestination'), purchase)).toBe(false);

    const travel = baseValues({ requestType: 'travel' });
    expect(isFieldVisible(field('vendor'), travel)).toBe(false);
    expect(isFieldVisible(field('budgetCode'), travel)).toBe(false);
    expect(isFieldVisible(field('hasReceipts'), travel)).toBe(false);
    expect(isFieldVisible(field('travelDestination'), travel)).toBe(true);
    expect(isFieldVisible(field('travelDays'), travel)).toBe(true);

    const reimbursement = baseValues({ requestType: 'reimbursement' });
    expect(isFieldVisible(field('hasReceipts'), reimbursement)).toBe(true);
    expect(isFieldVisible(field('vendor'), reimbursement)).toBe(false);
    expect(isFieldVisible(field('budgetCode'), reimbursement)).toBe(false);

    const software = baseValues({ requestType: 'software' });
    expect(isFieldVisible(field('vendor'), software)).toBe(true);
    expect(isFieldVisible(field('budgetCode'), software)).toBe(true);
    expect(isFieldVisible(field('hasReceipts'), software)).toBe(false);
  });

  it('omits hidden fields from visible fields and groups sections in order', () => {
    const travel = baseValues({ requestType: 'travel' });
    const visibleNames = getVisibleFields(APPROVAL_SCHEMA, travel).map((entry) => entry.name);
    expect(visibleNames).not.toContain('vendor');
    expect(visibleNames).not.toContain('budgetCode');
    expect(visibleNames).toContain('travelDestination');

    const sections = getVisibleSections(APPROVAL_SCHEMA, baseValues());
    expect(sections.map((entry) => entry.section.id)).toEqual(['basic', 'details', 'justification']);
    expect(sections[0]?.fields.map((entry) => entry.name)).toEqual([
      'requestTitle',
      'requestType',
      'department',
      'costCenter',
      'urgency',
    ]);
  });

  it('resolves dependent cost-center options from the department', () => {
    const costCenter = field('costCenter');
    expect(resolveFieldOptions(costCenter, baseValues()).map((option) => option.value)).toEqual([
      'ENG_PLATFORM',
      'ENG_DATA',
      'ENG_SECURITY',
    ]);
    expect(
      resolveFieldOptions(costCenter, baseValues({ department: 'design' })).map((option) => option.value),
    ).toEqual(['DES_CORE', 'DES_RESEARCH']);
    expect(resolveFieldOptions(costCenter, baseValues({ department: 'unknown' }))).toEqual([]);
    expect(resolveFieldOptions(field('requestType'), baseValues()).map((option) => option.value)).toEqual([
      'purchase',
      'reimbursement',
      'travel',
      'software',
    ]);
  });

  it('clears a cost center that no longer belongs to the selected department', () => {
    const stale = baseValues({ department: 'design', costCenter: 'ENG_PLATFORM' });
    expect(reconcileDependencies(APPROVAL_SCHEMA, stale).costCenter).toBe('');

    const valid = baseValues({ department: 'design', costCenter: 'DES_CORE' });
    expect(reconcileDependencies(APPROVAL_SCHEMA, valid).costCenter).toBe('DES_CORE');

    const empty = baseValues({ costCenter: '' });
    expect(reconcileDependencies(APPROVAL_SCHEMA, empty).costCenter).toBe('');
  });

  it('evaluates conditional requirements', () => {
    expect(isFieldRequired(field('requestTitle'), baseValues())).toBe(true);
    expect(isFieldRequired(field('budgetCode'), baseValues({ amount: '12000' }))).toBe(true);
    expect(isFieldRequired(field('budgetCode'), baseValues({ amount: '9999' }))).toBe(false);
    expect(isFieldRequired(field('justification'), baseValues())).toBe(false);
    expect(isFieldRequired(field('justification'), baseValues({ urgency: 'high' }))).toBe(true);
    expect(isFieldRequired(field('justification'), baseValues({ amount: '20000.01' }))).toBe(true);
    expect(isFieldRequired(field('justification'), baseValues({ amount: '20000' }))).toBe(false);
    expect(isFieldDisabled(field('amount'), baseValues())).toBe(false);
  });
});

describe('validation engine', () => {
  it('accepts a complete purchase request', () => {
    const result = validateForm(APPROVAL_SCHEMA, baseValues());
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.errorsByField).toEqual({});
  });

  it('reports required, length, and numeric issues on text and number fields', () => {
    const missingTitle = validateForm(APPROVAL_SCHEMA, baseValues({ requestTitle: '' }));
    expect(missingTitle.valid).toBe(false);
    expect(missingTitle.errorsByField.requestTitle?.[0]).toMatchObject({
      rule: 'required',
      messageKey: 'schema.errors.required',
    });

    const shortTitle = validateForm(APPROVAL_SCHEMA, baseValues({ requestTitle: 'abc' }));
    expect(shortTitle.errorsByField.requestTitle?.[0]).toMatchObject({
      rule: 'minLength',
      messageKey: 'schema.errors.minLength',
      params: { min: 4 },
    });

    const longTitle = validateForm(APPROVAL_SCHEMA, baseValues({ requestTitle: 'x'.repeat(61) }));
    expect(longTitle.errorsByField.requestTitle?.[0]).toMatchObject({
      rule: 'maxLength',
      params: { max: 60 },
    });

    const nonNumeric = validateForm(APPROVAL_SCHEMA, baseValues({ amount: 'abc' }));
    expect(nonNumeric.errorsByField.amount?.[0]).toMatchObject({
      rule: 'number',
      messageKey: 'schema.errors.number',
    });

    const tooSmall = validateForm(APPROVAL_SCHEMA, baseValues({ amount: '0' }));
    expect(tooSmall.errorsByField.amount?.[0]).toMatchObject({ rule: 'min', params: { min: 1 } });

    const tooLarge = validateForm(APPROVAL_SCHEMA, baseValues({ amount: '600000', urgency: 'high' }));
    expect(tooLarge.errorsByField.amount?.some((issue) => issue.rule === 'max')).toBe(true);
  });

  it('applies custom rules: urgency amount limit and department budget prefix', () => {
    const overLimit = validateForm(APPROVAL_SCHEMA, baseValues({ amount: '60000', urgency: 'normal' }));
    expect(overLimit.valid).toBe(false);
    const limitIssue = overLimit.errorsByField.amount?.find((issue) => issue.rule === 'custom');
    expect(limitIssue).toMatchObject({
      messageKey: 'schema.errors.custom.amountWithinUrgencyLimit',
      params: { limit: STANDARD_URGENCY_AMOUNT_LIMIT, urgency: 'normal' },
    });

    const urgent = validateForm(APPROVAL_SCHEMA, baseValues({ amount: '60000', urgency: 'high' }));
    expect(urgent.valid).toBe(true);

    const urgentOverHardCap = validateForm(
      APPROVAL_SCHEMA,
      baseValues({ amount: String(HIGH_URGENCY_AMOUNT_LIMIT + 1), urgency: 'high' }),
    );
    expect(urgentOverHardCap.errorsByField.amount?.some((issue) => issue.rule === 'max')).toBe(true);

    const wrongPrefix = validateForm(APPROVAL_SCHEMA, baseValues({ budgetCode: 'DES-2048' }));
    expect(wrongPrefix.valid).toBe(false);
    expect(wrongPrefix.errorsByField.budgetCode?.[0]).toMatchObject({
      rule: 'custom',
      messageKey: 'schema.errors.custom.budgetCodeMatchesDepartment',
      params: { prefix: 'ENG' },
    });

    const badPattern = validateForm(APPROVAL_SCHEMA, baseValues({ budgetCode: 'eng-2048' }));
    expect(badPattern.errorsByField.budgetCode?.some((issue) => issue.messageKey === 'schema.errors.budgetCodePattern')).toBe(
      true,
    );
  });

  it('requires budget codes only from 10,000 and skips empty optional fields', () => {
    const emptyOptional = validateForm(APPROVAL_SCHEMA, baseValues({ amount: '9999', budgetCode: '' }));
    expect(emptyOptional.errorsByField.budgetCode).toBeUndefined();
    expect(emptyOptional.valid).toBe(true);

    const emptyRequired = validateForm(APPROVAL_SCHEMA, baseValues({ amount: '10000', budgetCode: '' }));
    expect(emptyRequired.errorsByField.budgetCode?.[0]).toMatchObject({
      rule: 'required',
      messageKey: 'schema.errors.required',
    });
  });

  it('validates travel-only fields when travel is selected', () => {
    const travelBase = baseValues({ requestType: 'travel', vendor: '', budgetCode: '' });

    const valid = validateForm(APPROVAL_SCHEMA, {
      ...travelBase,
      travelDestination: 'Singapore',
      travelDays: '4',
    });
    expect(valid.valid).toBe(true);

    const missingDestination = validateForm(APPROVAL_SCHEMA, {
      ...travelBase,
      travelDestination: '',
      travelDays: '4',
    });
    expect(missingDestination.errorsByField.travelDestination?.[0]?.rule).toBe('required');

    const fractionalDays = validateForm(APPROVAL_SCHEMA, {
      ...travelBase,
      travelDestination: 'Singapore',
      travelDays: '2.5',
    });
    expect(fractionalDays.errorsByField.travelDays?.[0]).toMatchObject({ rule: 'integer' });

    const outOfRange = validateForm(APPROVAL_SCHEMA, {
      ...travelBase,
      travelDestination: 'Singapore',
      travelDays: '31',
    });
    expect(outOfRange.errorsByField.travelDays?.[0]).toMatchObject({ rule: 'max', params: { max: 30 } });
  });

  it('enforces conditional justification rules and must-be-true checkboxes', () => {
    const missingJustification = validateForm(APPROVAL_SCHEMA, baseValues({ urgency: 'high', justification: '' }));
    expect(missingJustification.errorsByField.justification?.[0]).toMatchObject({
      rule: 'required',
      messageKey: 'schema.errors.required',
    });

    const tooShort = validateForm(
      APPROVAL_SCHEMA,
      baseValues({ urgency: 'normal', amount: '12000', justification: 'too short' }),
    );
    expect(tooShort.errorsByField.justification?.[0]).toMatchObject({
      rule: 'minLength',
      params: { min: 10 },
    });

    const emptyOptional = validateForm(
      APPROVAL_SCHEMA,
      baseValues({ urgency: 'normal', amount: '12000', justification: '' }),
    );
    expect(emptyOptional.errorsByField.justification).toBeUndefined();

    const unacknowledged = validateForm(APPROVAL_SCHEMA, baseValues({ complianceAck: false }));
    expect(unacknowledged.errorsByField.complianceAck?.[0]).toMatchObject({
      rule: 'required',
      messageKey: 'schema.errors.mustBeTrue',
    });

    const noReceipts = validateForm(APPROVAL_SCHEMA, baseValues({ hasReceipts: false }));
    expect(noReceipts.errorsByField.hasReceipts?.[0]?.messageKey).toBe('schema.errors.mustBeTrue');
  });

  it('ignores hidden fields during validation', () => {
    const travel = baseValues({
      requestType: 'travel',
      vendor: '',
      budgetCode: '',
      hasReceipts: false,
      travelDestination: 'Singapore',
      travelDays: '3',
    });
    expect(validateField(field('vendor'), travel)).toEqual([]);
    expect(validateField(field('hasReceipts'), travel)).toEqual([]);
    expect(validateForm(APPROVAL_SCHEMA, travel).valid).toBe(true);
  });

  it('exposes custom rule definitions with parameter builders', () => {
    expect(CUSTOM_RULES.amountWithinUrgencyLimit.test('50000', { urgency: 'normal' })).toBe(true);
    expect(CUSTOM_RULES.amountWithinUrgencyLimit.test('50000.01', { urgency: 'low' })).toBe(false);
    expect(CUSTOM_RULES.amountWithinUrgencyLimit.test('500000', { urgency: 'high' })).toBe(true);
    expect(CUSTOM_RULES.amountWithinUrgencyLimit.params?.({
      urgency: 'high',
    }, field('amount'))).toEqual({ limit: HIGH_URGENCY_AMOUNT_LIMIT, urgency: 'high' });
    expect(CUSTOM_RULES.amountWithinUrgencyLimit.test('not-a-number', { urgency: 'low' })).toBe(true);

    expect(CUSTOM_RULES.budgetCodeMatchesDepartment.test('ENG-2048', { department: 'engineering' })).toBe(true);
    expect(CUSTOM_RULES.budgetCodeMatchesDepartment.test('MKT-2048', { department: 'engineering' })).toBe(false);
    expect(CUSTOM_RULES.budgetCodeMatchesDepartment.test('anything', { department: 'unknown' })).toBe(true);
    expect(
      CUSTOM_RULES.budgetCodeMatchesDepartment.params?.({ department: 'sales' }, field('budgetCode')),
    ).toEqual({ prefix: 'SLS' });
  });
});

describe('payload, completion stats, and option labels', () => {
  it('coerces payload values, trims strings, keeps booleans, and drops hidden/empty fields', () => {
    const payload = toPayload(
      APPROVAL_SCHEMA,
      baseValues({
        requestTitle: '  Portable monitors  ',
        amount: '3200.5',
        vendor: '  ',
        notifyStakeholders: false,
        travelDestination: 'ignored because hidden',
      }),
    );
    expect(payload.requestTitle).toBe('Portable monitors');
    expect(payload.amount).toBe(3200.5);
    expect(payload.hasReceipts).toBe(true);
    expect(payload.notifyStakeholders).toBe(false);
    expect(payload).not.toHaveProperty('vendor');
    expect(payload).not.toHaveProperty('travelDestination');
    expect(payload).not.toHaveProperty('travelDays');
  });

  it('computes completion stats over visible fields', () => {
    const stats = getCompletionStats(APPROVAL_SCHEMA, baseValues());
    expect(stats.visibleCount).toBe(13);
    expect(stats.totalRequired).toBe(11);
    expect(stats.completedRequired).toBe(11);
    expect(stats.filledCount).toBe(12);

    const incomplete = getCompletionStats(APPROVAL_SCHEMA, baseValues({ complianceAck: false, vendor: '' }));
    expect(incomplete.completedRequired).toBe(9);
    expect(incomplete.filledCount).toBe(10);
  });

  it('resolves option label keys for select and radio values', () => {
    expect(getOptionLabelKey(field('requestType'), baseValues())).toBe('schema.options.requestType.purchase');
    expect(getOptionLabelKey(field('costCenter'), baseValues({ costCenter: 'ENG_DATA' }))).toBe(
      'schema.options.costCenter.ENG_DATA',
    );
    expect(getOptionLabelKey(field('costCenter'), baseValues({ costCenter: '' }))).toBeNull();
    expect(getOptionLabelKey(field('vendor'), baseValues())).toBeNull();
    expect(getOptionLabelKey(field('requestType'), baseValues({ requestType: 'unknown' }))).toBeNull();
  });
});
