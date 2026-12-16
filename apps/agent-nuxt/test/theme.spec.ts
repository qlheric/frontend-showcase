import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useThemeStore } from '~/stores/theme';
import { THEME_STORAGE_KEY } from '#shared/chat';

beforeEach(() => {
  setActivePinia(createPinia());
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

describe('theme store', () => {
  it('defaults to dark and applies the dark attribute on hydrate', () => {
    const store = useThemeStore();
    expect(store.theme).toBe('dark');
    expect(store.isLight).toBe(false);
    store.hydrate();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('toggles between dark and light, updating the document and storage', () => {
    const store = useThemeStore();
    store.hydrate();

    store.toggle();
    expect(store.theme).toBe('light');
    expect(store.isLight).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');

    store.toggle();
    expect(store.theme).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('restores a persisted preference and ignores invalid stored values', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    setActivePinia(createPinia());
    const restored = useThemeStore();
    restored.hydrate();
    expect(restored.theme).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    localStorage.setItem(THEME_STORAGE_KEY, 'sepia');
    setActivePinia(createPinia());
    const fallback = useThemeStore();
    fallback.hydrate();
    expect(fallback.theme).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});
