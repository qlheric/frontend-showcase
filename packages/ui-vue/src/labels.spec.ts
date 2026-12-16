import { afterEach, describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import CommandPalette from './components/CommandPalette.vue';
import ToastViewport from './components/ToastViewport.vue';
import { addToast, clearToasts } from './composables/toast';
import { defaultUiLabels, resetUiLabels, setUiLabels } from './labels';
import type { CommandItem } from './types';

const items: CommandItem[] = [{ id: 'orders', label: 'Orders' }];

function mountPalette(props: Record<string, unknown> = {}) {
  return mount(CommandPalette, {
    props: { open: true, items, ...props },
    attachTo: document.body,
  });
}

function paletteInput(): HTMLInputElement {
  return document.querySelector<HTMLInputElement>('.ui-command__input')!;
}

describe('ui labels', () => {
  afterEach(() => {
    resetUiLabels();
    clearToasts();
  });

  it('falls back to the built-in labels', async () => {
    const wrapper = mountPalette();
    await nextTick();

    expect(paletteInput().getAttribute('aria-label')).toBe(defaultUiLabels.commandAriaLabel);
    expect(paletteInput().getAttribute('placeholder')).toBe(defaultUiLabels.commandPlaceholder);

    wrapper.unmount();
  });

  it('follows setUiLabels() for the strings the components own', async () => {
    setUiLabels({
      commandHintMove: 'Move',
      commandHintSelect: 'Select',
      commandHintClose: 'Close',
      toastRegion: 'Notifications',
      toastClose: 'Dismiss notification',
    });

    const palette = mountPalette();
    const viewport = mount(ToastViewport, { attachTo: document.body });
    addToast({ title: 'Saved' });
    await nextTick();

    expect(document.querySelector('.ui-command__footer')!.textContent).toContain('Move');
    expect(document.querySelector('.ui-command__footer')!.textContent).toContain('Close');
    expect(document.querySelector('.ui-toast__viewport')!.getAttribute('aria-label')).toBe(
      'Notifications',
    );
    expect(document.querySelector('.ui-toast__close')!.getAttribute('aria-label')).toBe(
      'Dismiss notification',
    );

    palette.unmount();
    viewport.unmount();
  });

  it('keeps explicit props ahead of the label store', async () => {
    setUiLabels({ commandAriaLabel: 'Commands', commandPlaceholder: 'Search…' });

    const wrapper = mountPalette({ ariaLabel: 'Explicit label', placeholder: 'Type here' });
    await nextTick();

    expect(paletteInput().getAttribute('aria-label')).toBe('Explicit label');
    expect(paletteInput().getAttribute('placeholder')).toBe('Type here');

    wrapper.unmount();
  });

  it('reacts to a locale change while the component stays mounted', async () => {
    const wrapper = mountPalette();
    await nextTick();

    setUiLabels({ commandHintClose: 'Close' });
    await nextTick();
    expect(document.querySelector('.ui-command__footer')!.textContent).toContain('Close');

    setUiLabels({ commandHintClose: 'Fermer' });
    await nextTick();
    expect(document.querySelector('.ui-command__footer')!.textContent).toContain('Fermer');

    wrapper.unmount();
  });
});
