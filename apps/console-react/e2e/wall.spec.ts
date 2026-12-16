import { expect, test } from '@playwright/test';

/**
 * 4K / wall-display adaptation check (project `chromium-wall`, 2560×1440).
 * Verifies that the container-query layout switches to the three-column grid,
 * scales type up via the token override, and never overflows horizontally.
 */
test.describe('Pulse console on a wall display', () => {
  test('uses the wide three-column layout without horizontal overflow', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.brand__name')).toBeVisible();
    await expect(page.locator('.table__row').first()).toBeVisible({ timeout: 10_000 });

    const layout = await page.evaluate(() => {
      const grid = document.querySelector('.console__grid') as HTMLElement | null;
      const trend = document.querySelector('.panel--trend')?.getBoundingClientRect();
      const feed = document.querySelector('.panel--feed')?.getBoundingClientRect();
      const region = document.querySelector('.panel--region')?.getBoundingClientRect();
      const service = document.querySelector('.panel--service')?.getBoundingClientRect();
      const table = document.querySelector('.panel--table')?.getBoundingClientRect();
      const kpiValue = document.querySelector('.kpi__value') as HTMLElement | null;
      return {
        areas: grid ? getComputedStyle(grid).gridTemplateAreas : '',
        trend: trend ? { x: trend.x, y: trend.y, width: trend.width, height: trend.height } : null,
        feed: feed ? { x: feed.x, y: feed.y, width: feed.width, height: feed.height } : null,
        region: region ? { x: region.x, y: region.y } : null,
        service: service ? { x: service.x, y: service.y } : null,
        table: table ? { x: table.x, y: table.y } : null,
        kpiFontSize: kpiValue ? Number.parseFloat(getComputedStyle(kpiValue).fontSize) : 0,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      };
    });

    // Wide grid areas apply (container query >= 1340px).
    expect(layout.areas).toContain('trend trend feed');
    expect(layout.areas).toContain('region service feed');

    // The alert rail sits to the right of the trend chart, spanning down to the table row.
    expect(layout.trend).not.toBeNull();
    expect(layout.feed).not.toBeNull();
    expect(layout.feed!.x).toBeGreaterThan(layout.trend!.x + layout.trend!.width - 1);
    expect(layout.feed!.y).toBeLessThanOrEqual(layout.trend!.y + 1);

    // Region and service panels share the middle row.
    expect(layout.service!.x).toBeGreaterThan(layout.region!.x);

    // The virtualized table sits below that row and stays inside the content column.
    expect(layout.table!.y).toBeGreaterThan(layout.region!.y);

    // Wall token override scales the KPI type up.
    expect(layout.kpiFontSize).toBeGreaterThanOrEqual(36);

    // Nothing overflows horizontally.
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.innerWidth + 1);
  });
});
