import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import CommandPalette from './CommandPalette.vue';
import type { CommandItem } from '../types';

const items: CommandItem[] = [
  { id: 'new-order', label: '新建订单', group: '操作', shortcut: ['Ctrl', 'N'] },
  { id: 'export', label: '导出数据', group: '操作', description: '导出当前筛选结果' },
  { id: 'theme', label: '切换主题', keywords: ['dark', 'light'] },
  { id: 'disabled', label: '不可用命令', disabled: true },
];

function mountPalette(open = true) {
  return mount(CommandPalette, {
    props: { open, items },
    attachTo: document.body,
  });
}

function optionLabels(): string[] {
  return [...document.querySelectorAll('.ui-command__item-label')].map((node) =>
    node.textContent?.trim() ?? '',
  );
}

describe('UiCommandPalette', () => {
  it('renders nothing while closed', async () => {
    const wrapper = mountPalette(false);
    await nextTick();
    expect(document.querySelector('.ui-command__content')).toBeNull();
    wrapper.unmount();
  });

  it('lists enabled items grouped by category', async () => {
    const wrapper = mountPalette();
    await nextTick();
    expect(optionLabels()).toEqual(['新建订单', '导出数据', '切换主题']);
    expect([...document.querySelectorAll('.ui-command__group')].map((n) => n.textContent)).toEqual([
      '操作',
    ]);
    wrapper.unmount();
  });

  it('filters by label, description and keywords', async () => {
    const wrapper = mountPalette();
    await nextTick();
    const input = document.querySelector<HTMLInputElement>('.ui-command__input')!;

    input.value = '导出';
    input.dispatchEvent(new Event('input'));
    await nextTick();
    expect(optionLabels()).toEqual(['导出数据']);

    input.value = 'dark';
    input.dispatchEvent(new Event('input'));
    await nextTick();
    expect(optionLabels()).toEqual(['切换主题']);

    wrapper.unmount();
  });

  it('shows the empty state when nothing matches', async () => {
    const wrapper = mountPalette();
    await nextTick();
    const input = document.querySelector<HTMLInputElement>('.ui-command__input')!;
    input.value = 'zzz';
    input.dispatchEvent(new Event('input'));
    await nextTick();
    expect(document.querySelector('.ui-command__empty')?.textContent).toBe('没有匹配的命令');
    wrapper.unmount();
  });

  it('moves the active option with arrow keys and wraps around', async () => {
    const wrapper = mountPalette();
    await nextTick();
    const input = document.querySelector<HTMLInputElement>('.ui-command__input')!;

    const activeIndex = () =>
      [...document.querySelectorAll('.ui-command__item')].findIndex((node) =>
        node.classList.contains('is-active'),
      );

    expect(activeIndex()).toBe(0);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await nextTick();
    expect(activeIndex()).toBe(1);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    await nextTick();
    expect(activeIndex()).toBe(0);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    await nextTick();
    expect(activeIndex()).toBe(2);

    wrapper.unmount();
  });

  it('emits select and closes on Enter', async () => {
    const wrapper = mountPalette();
    await nextTick();
    const input = document.querySelector<HTMLInputElement>('.ui-command__input')!;
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await nextTick();

    const selected = wrapper.emitted('select')?.[0]?.[0] as CommandItem;
    expect(selected.id).toBe('new-order');
    expect(wrapper.emitted('update:open')?.[0]).toEqual([false]);
    wrapper.unmount();
  });

  it('selects on click', async () => {
    const wrapper = mountPalette();
    await nextTick();
    document.querySelectorAll<HTMLElement>('.ui-command__item')[1]!.click();
    await nextTick();
    const selected = wrapper.emitted('select')?.[0]?.[0] as CommandItem;
    expect(selected.id).toBe('export');
    wrapper.unmount();
  });

  it('exposes combobox semantics', async () => {
    const wrapper = mountPalette();
    await nextTick();
    const input = document.querySelector('.ui-command__input')!;
    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('aria-expanded')).toBe('true');
    const listId = input.getAttribute('aria-controls');
    expect(document.getElementById(listId!)?.getAttribute('role')).toBe('listbox');
    expect(document.querySelectorAll('[role="option"]')).toHaveLength(3);
    wrapper.unmount();
  });

  it('resets the query when reopened', async () => {
    const wrapper = mountPalette();
    await nextTick();
    const input = document.querySelector<HTMLInputElement>('.ui-command__input')!;
    input.value = '导出';
    input.dispatchEvent(new Event('input'));
    await nextTick();

    await wrapper.setProps({ open: false });
    await wrapper.setProps({ open: true });
    await nextTick();
    expect(document.querySelector<HTMLInputElement>('.ui-command__input')!.value).toBe('');
    wrapper.unmount();
  });
});
