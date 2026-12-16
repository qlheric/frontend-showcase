import { describe, expect, it } from 'vitest';
import { h } from 'vue';
import { mount } from '@vue/test-utils';
import Checkbox from './Checkbox.vue';
import Field from './Field.vue';
import RadioGroup from './RadioGroup.vue';
import Select from './Select.vue';
import { expectNoSeriousA11yViolations } from '../test/a11y';

const options = [
  { value: 'paid', label: '已支付' },
  { value: 'refund', label: '退款中', disabled: true },
  { value: 'closed', label: '已关闭' },
];

describe('UiSelect', () => {
  it('renders a labelled trigger with the placeholder', () => {
    const wrapper = mount(Select, { props: { options, id: 'status' } });
    const trigger = wrapper.find('button');
    expect(trigger.attributes('id')).toBe('status');
    expect(trigger.text()).toContain('请选择');
  });

  it('shows the selected label', () => {
    const wrapper = mount(Select, { props: { options, modelValue: 'closed' } });
    expect(wrapper.find('button').text()).toContain('已关闭');
  });

  it('marks invalid state', () => {
    const wrapper = mount(Select, { props: { options, invalid: true } });
    expect(wrapper.find('button').attributes('aria-invalid')).toBe('true');
    expect(wrapper.find('button').classes()).toContain('is-invalid');
  });

  it('is disabled when requested', () => {
    const wrapper = mount(Select, { props: { options, disabled: true } });
    expect(wrapper.find('button').attributes('disabled')).toBeDefined();
  });

  it('has no serious accessibility violations', async () => {
    const wrapper = mount(Select, {
      props: { options, id: 'status', ariaLabel: '订单状态' },
      attachTo: document.body,
    });
    await expectNoSeriousA11yViolations(wrapper.element);
    wrapper.unmount();
  });

  it('takes its accessible name from the surrounding field label', () => {
    const wrapper = mount(Field, {
      props: { label: '订单状态', id: 'status' },
      slots: { default: () => h(Select, { options }) },
    });
    const trigger = wrapper.find('button');
    expect(trigger.attributes('aria-labelledby')).toBe('status-label');
    expect(wrapper.find('label').attributes('id')).toBe('status-label');
  });
});

describe('UiCheckbox', () => {
  it('renders a checkbox control with a label', () => {
    const wrapper = mount(Checkbox, { props: { label: '同意协议', id: 'agree' } });
    const control = wrapper.find('button');
    expect(control.attributes('role')).toBe('checkbox');
    expect(wrapper.find('label').attributes('for')).toBe('agree');
    expect(wrapper.text()).toContain('同意协议');
  });

  it('emits the new value on toggle', async () => {
    const wrapper = mount(Checkbox, { props: { modelValue: false } });
    await wrapper.find('button').trigger('click');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([true]);
  });

  it('supports the indeterminate state', () => {
    const wrapper = mount(Checkbox, { props: { modelValue: 'indeterminate' } });
    expect(wrapper.find('.ui-checkbox__indicator').text()).toBe('−');
    expect(wrapper.find('button').attributes('data-state')).toBe('indeterminate');
  });

  it('renders description text', () => {
    const wrapper = mount(Checkbox, { props: { label: '订阅', description: '每周一封' } });
    expect(wrapper.find('.ui-checkbox__description').text()).toBe('每周一封');
  });

  it('has no serious accessibility violations', async () => {
    const wrapper = mount(Checkbox, {
      props: { label: '同意协议', id: 'agree' },
      attachTo: document.body,
    });
    await expectNoSeriousA11yViolations(wrapper.element);
    wrapper.unmount();
  });
});

describe('UiRadioGroup', () => {
  const radioOptions = [
    { value: 'a', label: '方案 A', description: '快速' },
    { value: 'b', label: '方案 B' },
  ];

  it('renders one radio per option', () => {
    const wrapper = mount(RadioGroup, { props: { options: radioOptions, id: 'plan' } });
    expect(wrapper.findAll('[role="radio"]')).toHaveLength(2);
    expect(wrapper.text()).toContain('方案 A');
    expect(wrapper.text()).toContain('快速');
  });

  it('emits the selected value', async () => {
    const wrapper = mount(RadioGroup, { props: { options: radioOptions } });
    await wrapper.findAll('[role="radio"]')[1]!.trigger('click');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['b']);
  });

  it('supports horizontal orientation', () => {
    const wrapper = mount(RadioGroup, {
      props: { options: radioOptions, orientation: 'horizontal' },
    });
    expect(wrapper.classes()).toContain('ui-radio-group--horizontal');
  });

  it('has no serious accessibility violations', async () => {
    const wrapper = mount(RadioGroup, {
      props: { options: radioOptions, id: 'plan' },
      attachTo: document.body,
    });
    await expectNoSeriousA11yViolations(wrapper.element);
    wrapper.unmount();
  });
});
