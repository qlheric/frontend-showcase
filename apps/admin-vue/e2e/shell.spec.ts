import { expect, test } from '@playwright/test';
import { openApp, openCommandPalette, switchRole } from './helpers';

test.describe('App shell', () => {
  test('renders the dashboard with KPI cards, charts, and navigation', async ({ page }) => {
    await openApp(page);

    await expect(
      page.getByRole('heading', { level: 1, name: 'Operations overview' }),
    ).toBeVisible();
    await expect(page.locator('.kpi-card')).toHaveCount(4);
    await expect(page.locator('.echart')).toHaveCount(2);
    await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Dashboard', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  test('collapses the sidebar and toggles theme and language', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('button', { name: 'Collapse sidebar' }).click();
    await expect(page.locator('.app-shell')).toHaveClass(/is-collapsed/);
    await page.getByRole('button', { name: 'Expand sidebar' }).click();
    await expect(page.locator('.app-shell')).not.toHaveClass(/is-collapsed/);

    await page.getByRole('button', { name: 'Switch to light theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('button', { name: 'Switch language' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await expect(page.getByRole('heading', { level: 1, name: '运营概览' })).toBeVisible();
    await expect(page.getByRole('link', { name: '仪表盘', exact: true })).toBeVisible();
    // The shared component library follows the app locale.
    await expect(page.getByRole('region', { name: '通知' })).toHaveCount(1);

    await page.getByRole('button', { name: '切换语言' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-US');
    await expect(page.getByRole('region', { name: 'Notifications' })).toHaveCount(1);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Operations overview' }),
    ).toBeVisible();
  });

  test('opens the command palette with the keyboard shortcut and navigates', async ({ page }) => {
    await openApp(page);
    await openCommandPalette(page);

    const input = page.getByRole('combobox', { name: 'Command palette' });
    await input.fill('orders');
    await expect(page.getByRole('option', { name: /Orders/ })).toBeVisible();
    await expect(page.getByRole('option', { name: /Settings/ })).toHaveCount(0);
    // Keyboard hints come from the shared library and follow the app locale.
    await expect(page.locator('.ui-command__footer')).toContainText('Move');

    await input.press('Enter');
    await expect(page).toHaveURL(/\/orders$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Orders' })).toBeVisible();
    await expect(input).toBeHidden();
  });

  test('redirects role-restricted routes to the 403 page and hides navigation', async ({ page }) => {
    await openApp(page, '/settings');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Settings & access' }),
    ).toBeVisible();

    await switchRole(page, 'Auditor');
    await expect(page).toHaveURL(/\/forbidden\?/);
    await expect(page.getByRole('heading', { name: 'Access denied' }).first()).toBeVisible();
    await expect(page.locator('.status-page__requested')).toContainText('Requested path: /settings');
    await expect(page.getByRole('link', { name: 'Settings', exact: true })).toHaveCount(0);

    await page.getByRole('button', { name: 'Back to dashboard' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Operations overview' }),
    ).toBeVisible();
  });

  test('shows the 404 page for unknown routes', async ({ page }) => {
    await openApp(page, '/definitely-missing');

    await expect(page.getByRole('heading', { name: 'Page not found' }).first()).toBeVisible();
    await expect(page.locator('.status-page__requested')).toContainText(
      'Requested path: /definitely-missing',
    );
    await page.getByRole('button', { name: 'Back to dashboard' }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
