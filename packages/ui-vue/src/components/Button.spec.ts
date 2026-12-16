import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import Button from './Button.vue';
import { expectNoSeriousA11yViolations } from '../test/a11y';

describe('UiButton', () => {
  it('renders the label and default attributes', () => {
    const wrapper = mount(Button, { slots: { default: '保存' } });
    expect(wrapper.element.tagName).toBe('BUTTON');
    expect(wrapper.text()).toContain('保存');
    expect(wrapper.attributes('type')).toBe('button');
    expect(wrapper.classes()).toContain('ui-button--primary');
    expect(wrapper.classes()).toContain('ui-button--md');
  });

  it('emits click when enabled', async () => {
    const wrapper = mount(Button, { slots: { default: '确定' } });
    await wrapper.trigger('click');
    expect(wrapper.emitted('click')).toHaveLength(1);
  });

  it('does not emit click when disabled', async () => {
    const wrapper = mount(Button, { props: { disabled: true }, slots: { default: '确定' } });
    await wrapper.trigger('click');
    expect(wrapper.emitted('click')).toBeUndefined();
    expect(wrapper.attributes('disabled')).toBeDefined();
  });

  it('marks itself busy while loading and blocks clicks', async () => {
    const wrapper = mount(Button, { props: { loading: true }, slots: { default: '提交' } });
    expect(wrapper.attributes('aria-busy')).toBe('true');
    expect(wrapper.find('.ui-button__spinner').exists()).toBe(true);
    await wrapper.trigger('click');
    expect(wrapper.emitted('click')).toBeUndefined();
  });

  it('renders an anchor when href is provided and keeps it focusable when disabled', async () => {
    const wrapper = mount(Button, {
      props: { href: '/orders', disabled: true },
      slots: { default: '查看订单' },
    });
    expect(wrapper.element.tagName).toBe('A');
    expect(wrapper.attributes('href')).toBe('/orders');
    expect(wrapper.attributes('aria-disabled')).toBe('true');
    expect(wrapper.attributes('disabled')).toBeUndefined();
    await wrapper.trigger('click');
    expect(wrapper.emitted('click')).toBeUndefined();
  });

  it('applies variant, size and block modifiers', () => {
    const wrapper = mount(Button, {
      props: { variant: 'danger', size: 'lg', block: true },
      slots: { default: '删除' },
    });
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['ui-button--danger', 'ui-button--lg', 'is-block']),
    );
  });

  it('renders icon slots as decorative content', () => {
    const wrapper = mount(Button, {
      slots: { default: '搜索', icon: '<span data-icon>⌕</span>' },
    });
    const icon = wrapper.find('.ui-button__icon');
    expect(icon.exists()).toBe(true);
    expect(icon.attributes('aria-hidden')).toBe('true');
  });

  it('has no serious accessibility violations', async () => {
    const wrapper = mount(Button, {
      props: { iconOnly: true, ariaLabel: '关闭' },
      slots: { icon: '<span>✕</span>' },
      attachTo: document.body,
    });
    await expectNoSeriousA11yViolations(wrapper.element);
    wrapper.unmount();
  });
});
