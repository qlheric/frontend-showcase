import { expect, test } from '@playwright/test';
import { openApp } from './helpers';

const DATASET_TIMEOUT = 30_000;

test.describe('Orders — 100k virtualized grid', () => {
  test('renders the 100,000-row dataset with sorting and column visibility', async ({ page }) => {
    await openApp(page, '/orders');
    await expect(page.getByRole('heading', { level: 1, name: 'Orders' })).toBeVisible();
    await expect(page.locator('.orders-count')).toContainText('100,000 orders', {
      timeout: DATASET_TIMEOUT,
    });

    const grid = page.getByRole('grid');
    await expect(grid).toHaveAttribute('aria-rowcount', '100001');
    await expect(grid).toHaveAttribute('aria-label', /Orders grid, 100,000 rows/);

    // Only a window of rows is mounted even though 100k are loaded.
    const renderedRows = await grid.locator('[role="row"]').count();
    expect(renderedRows).toBeGreaterThan(2);
    expect(renderedRows).toBeLessThan(120);

    // Sorting: numeric columns declare `sortDescFirst`, so the first click sorts
    // descending (largest amounts first) and the second click flips to ascending.
    await page.getByRole('button', { name: 'Sort by Amount' }).click();
    const amountHeader = page.locator('[role="columnheader"]').filter({ hasText: 'Amount' });
    await expect(amountHeader).toHaveAttribute('aria-sort', 'descending');
    await page.getByRole('button', { name: 'Sort by Amount' }).click();
    await expect(amountHeader).toHaveAttribute('aria-sort', 'ascending');
    await expect(amountHeader.getByRole('button')).toHaveAttribute(
      'aria-label',
      'Sort by Amount',
    );

    // Column visibility: hide a column that is visible by default, confirm the
    // header disappears, then "Reset columns" restores the default set.
    // (`Risk score` and `Owner` are hidden by default, so reset keeps them hidden.)
    await page.getByRole('button', { name: 'Columns' }).click();
    await page.getByRole('checkbox', { name: 'Region' }).uncheck();
    await expect(
      page.locator('[role="columnheader"]').filter({ hasText: 'Region' }),
    ).toHaveCount(0);

    await page.getByRole('button', { name: 'Reset columns' }).click();
    await expect(
      page.locator('[role="columnheader"]').filter({ hasText: 'Region' }),
    ).toHaveCount(1);
  });

  test('filters rows and selects every row in the filtered result for export', async ({ page }) => {
    await openApp(page, '/orders');
    await expect(page.locator('.orders-count')).toContainText('100,000 orders', {
      timeout: DATASET_TIMEOUT,
    });

    await page.getByLabel('Filter by Customer').fill('a');
    await expect(page.locator('.orders-count')).not.toContainText('100,000 currently visible');
    await expect(page.getByRole('button', { name: /Clear filters/ })).toBeVisible();

    await page.getByRole('checkbox', { name: 'Select all filtered rows' }).check();
    await expect(page.locator('.orders-selection__text')).toContainText(/selected/);
    await expect(page.locator('.orders-selection__text')).toContainText(/All .* rows selected|^\d/);

    const exportButton = page.getByRole('button', { name: /^Export$/ });
    await expect(exportButton).toBeEnabled();
    await exportButton.click();
    await expect(page.getByText('Export job queued')).toBeVisible();
  });

  test('navigates rows with the keyboard and opens the detail drawer with Enter', async ({
    page,
  }) => {
    await openApp(page, '/orders');
    await expect(page.locator('.orders-count')).toContainText('100,000 orders', {
      timeout: DATASET_TIMEOUT,
    });

    const grid = page.getByRole('grid');
    await grid.focus();
    await expect(grid).toBeFocused();

    await page.keyboard.press('ArrowDown');
    await expect(grid.locator('.orders-row.is-active')).toHaveCount(1);

    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Order details');
    await expect(page).toHaveURL(/\?order=ORD-\d+/);
  });
});
