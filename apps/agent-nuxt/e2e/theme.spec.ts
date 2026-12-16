import { expect, test } from '@playwright/test';

/** Theme toggle: dark-first tokens, `data-theme` switching and persistence. */
test.describe('theme', () => {
  test('switches to light, persists across reload and restores dark', async ({ page }) => {
    await page.goto('/');
    const html = page.locator('html');

    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('button', { name: '切换到浅色主题' })).toBeVisible();

    await page.getByRole('button', { name: '切换到浅色主题' }).click();
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(page.getByRole('button', { name: '切换到深色主题' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(await page.evaluate(() => localStorage.getItem('forge.theme'))).toBe('light');

    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(page.getByRole('button', { name: '切换到深色主题' })).toBeVisible();

    await page.getByRole('button', { name: '切换到深色主题' }).click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => localStorage.getItem('forge.theme'))).toBe('dark');
  });
});
