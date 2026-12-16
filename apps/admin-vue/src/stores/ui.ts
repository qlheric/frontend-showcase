import { defineStore } from 'pinia';
import { ref } from 'vue';
import { i18n, isAppLocale, oppositeLocale, LOCALE_STORAGE_KEY, type AppLocale } from '@/i18n';
import { syncUiLabels } from '@/i18n/uiLabels';

export type Theme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'showcase.admin.theme';
export const SIDEBAR_STORAGE_KEY = 'showcase.admin.sidebar';

function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function readSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'collapsed';
  } catch {
    return false;
  }
}

function persist(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable (private mode / tests); preferences simply do not persist.
  }
}

export const useUiStore = defineStore('ui', () => {
  const theme = ref<Theme>(readTheme());
  const locale = ref<AppLocale>(
    isAppLocale(i18n.global.locale.value) ? i18n.global.locale.value : 'zh-CN',
  );
  const sidebarCollapsed = ref(readSidebarCollapsed());
  const commandPaletteOpen = ref(false);
  const mockDrawerOpen = ref(false);

  function applyTheme(): void {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = theme.value;
    }
  }

  function applyLocale(): void {
    i18n.global.locale.value = locale.value;
    syncUiLabels();
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale.value;
    }
  }

  function setTheme(next: Theme): void {
    theme.value = next;
    applyTheme();
    persist(THEME_STORAGE_KEY, next);
  }

  function toggleTheme(): void {
    setTheme(theme.value === 'dark' ? 'light' : 'dark');
  }

  function setLocale(next: AppLocale): void {
    if (!isAppLocale(next)) return;
    locale.value = next;
    applyLocale();
    persist(LOCALE_STORAGE_KEY, next);
  }

  function toggleLocale(): void {
    setLocale(oppositeLocale(locale.value));
  }

  function setSidebarCollapsed(collapsed: boolean): void {
    sidebarCollapsed.value = collapsed;
    persist(SIDEBAR_STORAGE_KEY, collapsed ? 'collapsed' : 'expanded');
  }

  function toggleSidebar(): void {
    setSidebarCollapsed(!sidebarCollapsed.value);
  }

  function openCommandPalette(): void {
    commandPaletteOpen.value = true;
  }

  function closeCommandPalette(): void {
    commandPaletteOpen.value = false;
  }

  function toggleCommandPalette(): void {
    commandPaletteOpen.value = !commandPaletteOpen.value;
  }

  function openMockDrawer(): void {
    mockDrawerOpen.value = true;
  }

  function closeMockDrawer(): void {
    mockDrawerOpen.value = false;
  }

  applyTheme();
  applyLocale();

  return {
    theme,
    locale,
    sidebarCollapsed,
    commandPaletteOpen,
    mockDrawerOpen,
    setTheme,
    toggleTheme,
    setLocale,
    toggleLocale,
    setSidebarCollapsed,
    toggleSidebar,
    openCommandPalette,
    closeCommandPalette,
    toggleCommandPalette,
    openMockDrawer,
    closeMockDrawer,
  };
});
