import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import Modal from './Modal.vue';
import Drawer from './Drawer.vue';
import { expectNoSeriousA11yViolations } from '../test/a11y';

describe('UiModal', () => {
  it('renders nothing while closed', async () => {
    const wrapper = mount(Modal, { props: { open: false }, attachTo: document.body });
    await nextTick();
    expect(document.querySelector('.ui-dialog__content')).toBeNull();
    wrapper.unmount();
  });

  it('renders title, description, body and footer inside a portal', async () => {
    const wrapper = mount(Modal, {
      props: { open: true, title: '删除订单', description: '此操作不可撤销' },
      slots: { default: '<p>订单 #1024</p>', footer: '<button type="button">确认删除</button>' },
      attachTo: document.body,
    });
    await nextTick();

    const content = document.querySelector('.ui-dialog__content');
    expect(content).not.toBeNull();
    expect(content!.textContent).toContain('删除订单');
    expect(content!.textContent).toContain('此操作不可撤销');
    expect(content!.textContent).toContain('订单 #1024');
    expect(content!.textContent).toContain('确认删除');
    expect(content!.classList.contains('ui-dialog--modal')).toBe(true);

    wrapper.unmount();
  });

  it('labels the dialog with its title', async () => {
    const wrapper = mount(Modal, {
      props: { open: true, title: '标题' },
      attachTo: document.body,
    });
    await nextTick();
    const content = document.querySelector('.ui-dialog__content')!;
    const titleId = content.getAttribute('aria-labelledby');
    expect(titleId).toBeTruthy();
    expect(document.getElementById(titleId!)?.textContent).toContain('标题');
    wrapper.unmount();
  });

  it('falls back to a visually hidden title when none is given', async () => {
    const wrapper = mount(Modal, {
      props: { open: true, ariaLabel: '订单详情' },
      attachTo: document.body,
    });
    await nextTick();
    const content = document.querySelector('.ui-dialog__content')!;
    const titleId = content.getAttribute('aria-labelledby');
    expect(document.getElementById(titleId!)?.textContent).toContain('订单详情');
    wrapper.unmount();
  });

  it('emits update:open when the close button is clicked', async () => {
    const wrapper = mount(Modal, {
      props: { open: true, title: '标题' },
      attachTo: document.body,
    });
    await nextTick();
    const close = document.querySelector<HTMLButtonElement>('.ui-dialog__close')!;
    close.click();
    await nextTick();
    expect(wrapper.emitted('update:open')?.[0]).toEqual([false]);
    wrapper.unmount();
  });

  it('can hide the close button', async () => {
    const wrapper = mount(Modal, {
      props: { open: true, title: '标题', showClose: false },
      attachTo: document.body,
    });
    await nextTick();
    expect(document.querySelector('.ui-dialog__close')).toBeNull();
    wrapper.unmount();
  });

  it('has no serious accessibility violations', async () => {
    const wrapper = mount(Modal, {
      props: { open: true, title: '删除订单', description: '不可撤销' },
      slots: { default: '<p>正文</p>' },
      attachTo: document.body,
    });
    await nextTick();
    await expectNoSeriousA11yViolations(document.querySelector('.ui-dialog__content')!);
    wrapper.unmount();
  });
});

describe('UiDrawer', () => {
  it('renders a right drawer by default', async () => {
    const wrapper = mount(Drawer, {
      props: { open: true, title: '订单详情' },
      slots: { default: '<p>详情内容</p>' },
      attachTo: document.body,
    });
    await nextTick();
    const content = document.querySelector('.ui-dialog__content')!;
    expect(content.classList.contains('ui-dialog--drawer')).toBe(true);
    expect(content.classList.contains('ui-dialog--right')).toBe(true);
    expect(content.textContent).toContain('详情内容');
    wrapper.unmount();
  });

  it('supports left and bottom sides', async () => {
    const left = mount(Drawer, { props: { open: true, side: 'left' }, attachTo: document.body });
    await nextTick();
    expect(document.querySelector('.ui-dialog--left')).not.toBeNull();
    left.unmount();

    const bottom = mount(Drawer, { props: { open: true, side: 'bottom' }, attachTo: document.body });
    await nextTick();
    expect(document.querySelector('.ui-dialog--bottom')).not.toBeNull();
    bottom.unmount();
  });

  it('applies the size modifier', async () => {
    const wrapper = mount(Drawer, {
      props: { open: true, size: 'lg' },
      attachTo: document.body,
    });
    await nextTick();
    expect(document.querySelector('.ui-dialog--lg')).not.toBeNull();
    wrapper.unmount();
  });
});
