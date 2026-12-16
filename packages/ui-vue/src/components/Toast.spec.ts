import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import ToastViewport from './ToastViewport.vue';
import { addToast, clearToasts, dismissToast, pauseToast, resumeToast, useToast } from '../composables/toast';

describe('toast queue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    clearToasts();
  });

  afterEach(() => {
    clearToasts();
    vi.useRealTimers();
  });

  it('adds a toast with defaults and returns its id', () => {
    const id = addToast({ title: '已保存' });
    const { toasts } = useToast();
    expect(toasts.value).toHaveLength(1);
    expect(toasts.value[0]).toMatchObject({
      id,
      title: '已保存',
      tone: 'neutral',
      duration: 5000,
      dismissible: true,
    });
  });

  it('keeps the queue capped by replacing an existing id', () => {
    addToast({ id: 'sync', title: '同步中' });
    addToast({ id: 'sync', title: '同步完成', tone: 'success' });
    const { toasts } = useToast();
    expect(toasts.value).toHaveLength(1);
    expect(toasts.value[0]!.title).toBe('同步完成');
  });

  it('auto dismisses after the duration', () => {
    addToast({ title: '提示', duration: 1000 });
    const { toasts } = useToast();
    vi.advanceTimersByTime(999);
    expect(toasts.value).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(toasts.value).toHaveLength(0);
  });

  it('never auto dismisses when duration is 0', () => {
    addToast({ title: '常驻', duration: 0 });
    vi.advanceTimersByTime(60_000);
    expect(useToast().toasts.value).toHaveLength(1);
  });

  it('pauses and resumes the timer', () => {
    const id = addToast({ title: '悬停暂停', duration: 1000 });
    pauseToast(id);
    vi.advanceTimersByTime(5000);
    expect(useToast().toasts.value).toHaveLength(1);

    resumeToast(id);
    vi.advanceTimersByTime(1000);
    expect(useToast().toasts.value).toHaveLength(0);
  });

  it('dismisses and clears', () => {
    const a = addToast({ title: 'A' });
    addToast({ title: 'B' });
    dismissToast(a);
    expect(useToast().toasts.value.map((toast) => toast.title)).toEqual(['B']);
    clearToasts();
    expect(useToast().toasts.value).toHaveLength(0);
  });
});

describe('UiToastViewport', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    clearToasts();
  });

  afterEach(() => {
    clearToasts();
    vi.useRealTimers();
  });

  it('renders queued toasts in a polite live region', async () => {
    const wrapper = mount(ToastViewport, { attachTo: document.body });
    addToast({ title: '已删除', description: '订单 #1024', tone: 'danger' });
    await nextTick();

    const viewport = document.querySelector('.ui-toast__viewport')!;
    expect(viewport.getAttribute('aria-live')).toBe('polite');
    const toast = document.querySelector('.ui-toast')!;
    expect(toast.getAttribute('role')).toBe('status');
    expect(toast.classList.contains('ui-toast--danger')).toBe(true);
    expect(toast.textContent).toContain('已删除');
    expect(toast.textContent).toContain('订单 #1024');

    wrapper.unmount();
  });

  it('renders an action and a dismiss button', async () => {
    const wrapper = mount(ToastViewport, { attachTo: document.body });
    const onClick = vi.fn();
    addToast({ title: '删除成功', action: { label: '撤销', onClick } });
    await nextTick();

    document.querySelector<HTMLButtonElement>('.ui-toast__action')!.click();
    expect(onClick).toHaveBeenCalledTimes(1);

    document.querySelector<HTMLButtonElement>('.ui-toast__close')!.click();
    await nextTick();
    expect(document.querySelector('.ui-toast')).toBeNull();

    wrapper.unmount();
  });

  it('hides the dismiss button when the toast is not dismissible', async () => {
    const wrapper = mount(ToastViewport, { attachTo: document.body });
    addToast({ title: '处理中', dismissible: false });
    await nextTick();
    expect(document.querySelector('.ui-toast__close')).toBeNull();
    wrapper.unmount();
  });

  it('pauses while hovered and resumes on leave', async () => {
    const wrapper = mount(ToastViewport, { attachTo: document.body });
    addToast({ title: '悬停', duration: 1000 });
    await nextTick();

    const toast = document.querySelector<HTMLElement>('.ui-toast')!;
    toast.dispatchEvent(new MouseEvent('mouseenter'));
    vi.advanceTimersByTime(5000);
    await nextTick();
    expect(document.querySelector('.ui-toast')).not.toBeNull();

    toast.dispatchEvent(new MouseEvent('mouseleave'));
    vi.advanceTimersByTime(1000);
    await nextTick();
    expect(document.querySelector('.ui-toast')).toBeNull();

    wrapper.unmount();
  });
});
