import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia, type Pinia } from 'pinia';
import { i18n } from '@/i18n';
import type { Permission } from '@/permissions';
import { useSessionStore } from '@/stores/session';
import PermissionButton from './PermissionButton.vue';

function mountButton(
  pinia: Pinia,
  props: { permission: Permission; mode?: 'disable' | 'hide'; disabled?: boolean },
  label = 'Run action',
) {
  return mount(PermissionButton, {
    props,
    slots: { default: () => label },
    global: { plugins: [pinia, i18n] },
  });
}

let pinia: Pinia;

beforeEach(() => {
  localStorage.clear();
  i18n.global.locale.value = 'en-US';
  pinia = createPinia();
  setActivePinia(pinia);
});

describe('PermissionButton', () => {
  it('renders an enabled button and emits click when the role holds the permission', async () => {
    useSessionStore(pinia).setRole('admin');
    const wrapper = mountButton(pinia, { permission: 'approvals.reject' });

    const button = wrapper.find('button');
    expect(button.exists()).toBe(true);
    expect(button.attributes('disabled')).toBeUndefined();
    expect(wrapper.find('.permission-gate').exists()).toBe(false);

    await button.trigger('click');
    expect(wrapper.emitted('click')).toHaveLength(1);
  });

  it('disables the button and explains the missing permission in disable mode', async () => {
    useSessionStore(pinia).setRole('auditor');
    const wrapper = mountButton(pinia, { permission: 'orders.refund' });

    const button = wrapper.find('button');
    expect(button.exists()).toBe(true);
    expect(button.attributes('disabled')).toBeDefined();

    const gate = wrapper.find('.permission-gate');
    expect(gate.exists()).toBe(true);
    expect(gate.attributes('data-permission')).toBe('orders.refund');
    expect(gate.attributes('tabindex')).toBe('0');
    expect(gate.attributes('title')).toContain('Auditor');
    expect(gate.attributes('title')).toContain('Refund orders');

    await button.trigger('click');
    expect(wrapper.emitted('click')).toBeUndefined();
  });

  it('hides the button entirely in hide mode when permission is missing', () => {
    useSessionStore(pinia).setRole('operator');
    const wrapper = mountButton(pinia, { permission: 'approvals.override', mode: 'hide' });

    expect(wrapper.find('button').exists()).toBe(false);
    expect(wrapper.find('.permission-gate').exists()).toBe(false);
    expect(wrapper.text()).toBe('');
  });

  it('allows operator actions that are in the operator matrix', async () => {
    useSessionStore(pinia).setRole('operator');
    const wrapper = mountButton(pinia, { permission: 'orders.export' });

    expect(wrapper.find('button').attributes('disabled')).toBeUndefined();
    await wrapper.find('button').trigger('click');
    expect(wrapper.emitted('click')).toHaveLength(1);
  });

  it('does not emit when the permission is granted but the button is disabled by the caller', async () => {
    useSessionStore(pinia).setRole('admin');
    const wrapper = mountButton(pinia, { permission: 'orders.export', disabled: true });

    const button = wrapper.find('button');
    expect(button.attributes('disabled')).toBeDefined();
    await button.trigger('click');
    expect(wrapper.emitted('click')).toBeUndefined();
  });
});
