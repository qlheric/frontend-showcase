import { expect, type Page } from '@playwright/test';

/** Keyboard modifier used by the command palette shortcut on the current OS. */
export const MOD_KEY = process.platform === 'darwin' ? 'Meta' : 'Control';

/**
 * Seeds the persisted preferences before the app boots so every spec runs in a
 * known state (English, dark theme, admin role) regardless of prior runs.
 */
export async function openApp(page: Page, path = '/'): Promise<void> {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem('showcase.admin.locale', 'en-US');
      window.localStorage.setItem('showcase.admin.theme', 'dark');
      window.localStorage.setItem('showcase.admin.role', 'admin');
    } catch {
      // Storage can be unavailable in private modes; the app falls back to its defaults.
    }
  });
  await page.goto(path);
  // The app mounts only after the MSW Service Worker has started, which happens
  // after the `load` event. Wait for the shell so global shortcuts are live
  // before a spec presses keys.
  await expect(page.locator('.app-shell')).toBeVisible();
}

export async function switchRole(
  page: Page,
  role: 'Admin' | 'Operator' | 'Auditor',
): Promise<void> {
  await page.getByRole('combobox', { name: 'Switch role' }).click();
  await page.getByRole('option', { name: role, exact: true }).click();
}

export async function openCommandPalette(page: Page): Promise<void> {
  await page.keyboard.press(`${MOD_KEY}+k`);
  await expect(page.getByRole('combobox', { name: 'Command palette' })).toBeVisible();
}
