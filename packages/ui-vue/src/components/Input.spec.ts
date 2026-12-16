import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import Field from './Field.vue';
import Input from './Input.vue';
import { expectNoSeriousA11yViolations } from '../test/a11y';

describe('UiInput', () => {
  it('emits update:modelValue with the raw value', async () => {
    const wrapper = mount(Input, { props: { modelValue: '' } });
    await wrapper.find('input').setValue('abc');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['abc']);
  });

  it('renders null model value as an empty string', () => {
    const wrapper = mount(Input, { props: { modelValue: null } });
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('');
  });

  it('marks invalid state for assistive tech', () => {
    const wrapper = mount(Input, { props: { invalid: true } });
    expect(wrapper.find('input').attributes('aria-invalid')).toBe('true');
    expect(wrapper.classes()).toContain('is-invalid');
  });

  it('forwards blur, focus and keydown', async () => {
    const wrapper = mount(Input);
    const input = wrapper.find('input');
    await input.trigger('focus');
    await input.trigger('blur');
    await input.trigger('keydown', { key: 'Enter' });
    expect(wrapper.emitted('focus')).toHaveLength(1);
    expect(wrapper.emitted('blur')).toHaveLength(1);
    expect(wrapper.emitted('keydown')).toHaveLength(1);
  });

  it('exposes focus()', () => {
    const wrapper = mount(Input, { attachTo: document.body });
    (wrapper.vm as unknown as { focus: () => void }).focus();
    expect(document.activeElement).toBe(wrapper.find('input').element);
    wrapper.unmount();
  });

  it('renders affix slots', () => {
    const wrapper = mount(Input, {
      slots: { prefix: '<span>¥</span>', suffix: '<span>元</span>' },
    });
    expect(wrapper.findAll('.ui-input__affix')).toHaveLength(2);
    expect(wrapper.classes()).toContain('has-prefix');
  });

  it('inherits id and aria-describedby from UiField', async () => {
    const Harness = defineComponent({
      components: { Field, Input },
      template: `
        <Field label="邮箱" hint="用于接收通知" error="格式不正确">
          <Input />
        </Field>
      `,
    });
    const wrapper = mount(Harness, { attachTo: document.body });

    const input = wrapper.find('input');
    const label = wrapper.find('label');
    const error = wrapper.find('.ui-field__error');
    const hint = wrapper.find('.ui-field__hint');

    expect(input.attributes('id')).toBe(label.attributes('for'));
    expect(input.attributes('aria-describedby')).toBe(
      `${error.attributes('id')} ${hint.attributes('id')}`,
    );
    expect(input.attributes('aria-invalid')).toBe('true');
    expect(error.attributes('role')).toBe('alert');

    await expectNoSeriousA11yViolations(wrapper.element);
    wrapper.unmount();
  });

  it('prefers explicit props over field context', () => {
    const Harness = defineComponent({
      components: { Field, Input },
      template: `<Field label="名称"><Input id="custom" aria-describedby="custom-desc" /></Field>`,
    });
    const wrapper = mount(Harness);
    expect(wrapper.find('input').attributes('id')).toBe('custom');
    expect(wrapper.find('input').attributes('aria-describedby')).toBe('custom-desc');
  });

  it('renders a bare input without a field wrapper', () => {
    const wrapper = mount(Input, { props: { id: 'solo' } });
    expect(wrapper.find('input').attributes('id')).toBe('solo');
    expect(wrapper.find('input').attributes('aria-describedby')).toBeUndefined();
  });

  it('keeps the control usable when disabled', () => {
    const wrapper = mount(Input, { props: { disabled: true } });
    expect(wrapper.find('input').attributes('disabled')).toBeDefined();
    expect(wrapper.classes()).toContain('is-disabled');
  });

  it('supports a custom aria-describedby via render function harness', () => {
    const wrapper = mount({
      render: () => h(Input, { 'aria-describedby': 'x' }),
    });
    expect(wrapper.find('input').attributes('aria-describedby')).toBe('x');
  });
});
