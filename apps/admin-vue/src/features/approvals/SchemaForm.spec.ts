import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import type { FormValues } from '@/api/types';
import { i18n } from '@/i18n';
import SchemaForm from './SchemaForm.vue';
import { getDefaultValues, validateForm } from './engine';
import { APPROVAL_SCHEMA } from './schema';

interface SchemaFormExposed {
  validateAll: () => ReturnType<typeof validateForm>;
  touchAll: () => void;
  resetTouched: () => void;
}

const mounted: VueWrapper[] = [];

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

function mountForm(modelValue: FormValues) {
  const wrapper: VueWrapper = mount(SchemaForm, {
    props: {
      schema: APPROVAL_SCHEMA,
      modelValue,
      // Wire v-model back into the prop so validation sees the emitted values.
      'onUpdate:modelValue': (value: FormValues) => {
        void wrapper.setProps({ modelValue: value });
      },
    },
    global: { plugins: [i18n] },
    attachTo: document.body,
  });
  mounted.push(wrapper);
  return wrapper;
}

function exposed(wrapper: VueWrapper): SchemaFormExposed {
  return wrapper.vm as unknown as SchemaFormExposed;
}

beforeEach(() => {
  localStorage.clear();
  i18n.global.locale.value = 'en-US';
});

afterEach(() => {
  while (mounted.length > 0) mounted.pop()?.unmount();
  document.body.innerHTML = '';
});

describe('SchemaForm', () => {
  it('renders grouped sections and type-specific fields from the schema', async () => {
    const wrapper = mountForm(baseValues());

    const headings = wrapper.findAll('h3').map((node) => node.text());
    expect(headings).toEqual([
      'Request overview',
      'Request details',
      'Justification & compliance',
    ]);

    expect(wrapper.find('#approval-request-field-vendor').exists()).toBe(true);
    expect(wrapper.find('#approval-request-field-budgetCode').exists()).toBe(true);
    expect(wrapper.find('#approval-request-field-travelDestination').exists()).toBe(false);

    await wrapper.setProps({ modelValue: baseValues({ requestType: 'travel' }) });
    await nextTick();

    expect(wrapper.find('#approval-request-field-vendor').exists()).toBe(false);
    expect(wrapper.find('#approval-request-field-budgetCode').exists()).toBe(false);
    expect(wrapper.find('#approval-request-field-hasReceipts').exists()).toBe(false);
    expect(wrapper.find('#approval-request-field-travelDestination').exists()).toBe(true);
    expect(wrapper.find('#approval-request-field-travelDays').exists()).toBe(true);
  });

  it('validates all fields, marks them touched, and renders error messages', async () => {
    const defaults = getDefaultValues(APPROVAL_SCHEMA);
    const wrapper = mountForm(defaults);

    expect(wrapper.text()).not.toContain('This field is required');

    const result = exposed(wrapper).validateAll();
    expect(result.valid).toBe(false);
    expect(result.errorsByField.requestTitle?.[0]?.messageKey).toBe('schema.errors.required');
    await nextTick();

    expect(wrapper.text()).toContain('This field is required');
    expect(wrapper.find('#approval-request-field-requestTitle').attributes('aria-invalid')).toBe('true');
    expect(wrapper.find('#approval-request-field-requestTitle').attributes('aria-describedby')).toContain('-error');

    exposed(wrapper).resetTouched();
    await nextTick();
    expect(wrapper.text()).not.toContain('This field is required');
  });

  it('emits updates with reconciled dependent values', async () => {
    const wrapper = mountForm(baseValues());

    await wrapper.find('#approval-request-field-requestTitle').setValue('Updated request title');

    const emitted = wrapper.emitted('update:modelValue');
    expect(emitted).toBeTruthy();
    const latest = emitted?.[emitted.length - 1]?.[0] as FormValues | undefined;
    expect(latest?.requestTitle).toBe('Updated request title');
    expect(latest?.costCenter).toBe('ENG_PLATFORM');
  });

  it('clears an invalid dependent select when another field is edited', async () => {
    // department=design with an engineering cost center is an inconsistent pair.
    const wrapper = mountForm(baseValues({ department: 'design', costCenter: 'ENG_PLATFORM' }));

    await wrapper.find('#approval-request-field-requestTitle').setValue('Design team request');

    const emitted = wrapper.emitted('update:modelValue');
    const latest = emitted?.[emitted.length - 1]?.[0] as FormValues | undefined;
    expect(latest?.costCenter).toBe('');
    expect(latest?.requestTitle).toBe('Design team request');
  });

  it('re-validates touched fields live after the value changes', async () => {
    const wrapper = mountForm(baseValues());
    const input = wrapper.find('#approval-request-field-requestTitle');

    await input.setValue('abc');
    await nextTick();
    expect(wrapper.text()).toContain('Enter at least 4 characters');

    await input.setValue('abcd');
    await nextTick();
    expect(wrapper.text()).not.toContain('Enter at least 4 characters');
  });
});
