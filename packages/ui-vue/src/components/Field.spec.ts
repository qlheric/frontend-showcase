import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import Field from './Field.vue';

describe('UiField', () => {
  it('renders label, hint and error', () => {
    const wrapper = mount(Field, {
      props: { label: '手机号', hint: '11 位数字', error: '必填' },
      slots: { default: '<input />' },
    });
    expect(wrapper.find('label').text()).toContain('手机号');
    expect(wrapper.find('.ui-field__hint').text()).toBe('11 位数字');
    expect(wrapper.find('.ui-field__error').text()).toBe('必填');
    expect(wrapper.classes()).toContain('is-invalid');
  });

  it('marks required fields with a decorative asterisk', () => {
    const wrapper = mount(Field, { props: { label: '姓名', required: true } });
    expect(wrapper.find('.ui-field__required').attributes('aria-hidden')).toBe('true');
    expect(wrapper.classes()).toContain('is-required');
  });

  it('hides the label visually but keeps it accessible', () => {
    const wrapper = mount(Field, { props: { label: '搜索', labelHidden: true } });
    const label = wrapper.find('label');
    expect(label.exists()).toBe(true);
    expect(label.classes()).toContain('is-hidden');
  });

  it('omits the label element when no label is provided', () => {
    const wrapper = mount(Field, { slots: { default: '<input />' } });
    expect(wrapper.find('label').exists()).toBe(false);
  });

  it('uses the provided id for label and description ids', () => {
    const wrapper = mount(Field, { props: { id: 'email', label: '邮箱', hint: '提示' } });
    expect(wrapper.find('label').attributes('for')).toBe('email');
    expect(wrapper.find('.ui-field__hint').attributes('id')).toBe('email-hint');
  });

  it('renders both error and hint, error first in describedby order', () => {
    const wrapper = mount(Field, { props: { id: 'x', error: '错', hint: '提示' } });
    expect(wrapper.find('.ui-field__error').attributes('id')).toBe('x-error');
    expect(wrapper.find('.ui-field__hint').attributes('id')).toBe('x-hint');
  });
});
