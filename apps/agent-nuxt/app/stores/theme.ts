import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { THEME_STORAGE_KEY } from '#shared/chat';

export type ThemeMode = 'dark' | 'light';

function applyTheme(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', mode);
}

/**
 * Dark-first theme store. The palette itself lives in `@showcase/tokens`
 * (`:root` = dark, `[data-theme='light']` = light override), so switching only
 * updates the `data-theme` attribute on `<html>` and persists the choice.
 */
export const useThemeStore = defineStore('theme', () => {
  const theme = ref<ThemeMode>('dark');
  const isLight = computed(() => theme.value === 'light');

  function setTheme(next: ThemeMode): void {
    theme.value = next;
    applyTheme(next);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Storage can be unavailable (private mode); theme still applies in memory.
      }
    }
  }

  function toggle(): void {
    setTheme(isLight.value ? 'dark' : 'light');
  }

  /** Read the persisted preference (if any) and apply it to the document. */
  function hydrate(): void {
    let stored: string | null = null;
    if (typeof localStorage !== 'undefined') {
      try {
        stored = localStorage.getItem(THEME_STORAGE_KEY);
      } catch {
        stored = null;
      }
    }
    if (stored === 'light' || stored === 'dark') theme.value = stored;
    applyTheme(theme.value);
  }

  return { theme, isLight, setTheme, toggle, hydrate };
});
