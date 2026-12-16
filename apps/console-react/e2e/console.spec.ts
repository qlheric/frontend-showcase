import { expect, test } from '@playwright/test';

/**
 * Main-flow E2E specs for the Pulse console, run against the real app
 * (MSW + Web Worker + ECharts) in Chromium via
 * `pnpm --filter @showcase/console-react run test:e2e`. Playwright starts its
 * own dev server on `E2E_PORT` (default 5274) and never reuses an existing one.
 */

const KPI_THROUGHPUT = '[data-kpi="throughput"] .kpi__value';
const LIVE_PILL = '.live-pill';
const SLIDER = '时间线回放位置';

test.describe('Pulse console', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.brand__name')).toBeVisible();
    await expect(page.locator(LIVE_PILL)).toContainText('LIVE');
    await expect(page.getByRole('grid', { name: '实时事件流' })).toBeVisible();
    await expect(page.locator('.table__row').first()).toBeVisible();
  });

  test('streams live telemetry into KPIs, charts and the virtualized event grid', async ({ page }) => {
    // All three ECharts views mounted with an accessible summary and a canvas.
    await expect(page.locator('.chart__host[role="img"]')).toHaveCount(3);
    await expect(page.locator('.chart__host canvas')).toHaveCount(3);
    await expect(page.locator('.kpis .kpi')).toHaveCount(4);

    // KPIs are populated once the worker emits frames.
    await expect
      .poll(async () => Number((await page.locator(KPI_THROUGHPUT).innerText()).replace(/,/g, '')), {
        timeout: 10_000,
      })
      .toBeGreaterThan(0);

    // The stream keeps advancing: the buffered frame counter grows.
    const spec = page.locator('.topbar__spec');
    const readFrames = async (): Promise<number> => {
      const text = (await spec.innerText()) ?? '';
      const match = /缓冲\s*(\d+)\s*帧/.exec(text);
      return match ? Number(match[1]) : 0;
    };
    await expect.poll(readFrames, { timeout: 10_000 }).toBeGreaterThan(0);
    const first = await readFrames();
    await expect.poll(readFrames, { timeout: 8_000 }).toBeGreaterThan(first);
  });

  test('pauses live streaming, scrubs the timeline and returns to live', async ({ page }) => {
    const slider = page.getByRole('slider', { name: SLIDER });
    // Precondition: the slider is disabled with max=0 until the worker has
    // emitted frames, so wait for a scrubbable buffer before reading the
    // starting position (otherwise the cursor is pinned at 0 and ArrowLeft is
    // clamped at the slider minimum).
    await expect
      .poll(async () => Number(await slider.getAttribute('max')), { timeout: 15_000 })
      .toBeGreaterThanOrEqual(8);
    const initialValue = Number(await slider.inputValue());
    expect(initialValue).toBeGreaterThan(0);

    await page.getByRole('button', { name: '暂停实时流' }).click();
    await expect(page.locator(LIVE_PILL)).toContainText('REPLAY');
    await expect(page.getByRole('button', { name: '回到实时' })).toBeEnabled();

    // Keyboard scrubbing moves the cursor earlier; the topbar clock reflects it.
    await slider.focus();
    const clockBefore = await page.locator('.topbar__clock').innerText();
    for (let i = 0; i < 6; i += 1) await page.keyboard.press('ArrowLeft');
    await expect.poll(async () => Number(await slider.inputValue())).toBeLessThan(initialValue);
    await expect(page.locator('.topbar__clock')).not.toHaveText(clockBefore);
    await expect(page.locator('.timeline__status')).toContainText('回放');
    await expect(page.locator('.timeline__status')).toContainText('后台持续缓冲');

    // Stepping back leaves the stream buffering: the slider max grows beyond the cursor.
    const pinned = Number(await slider.inputValue());
    const max = Number(await slider.getAttribute('max'));
    expect(max).toBeGreaterThanOrEqual(pinned);

    await page.getByRole('button', { name: '回到实时' }).click();
    await expect(page.locator(LIVE_PILL)).toContainText('LIVE');
    await expect(page.locator('.timeline__status')).toContainText('实时跟随');
    // Live mode tracks the newest frame. `value` and `max` are read atomically
    // in one page evaluation because `max` keeps growing while the poll runs.
    await expect
      .poll(async () =>
        slider.evaluate((node) => {
          const input = node as HTMLInputElement;
          return Number(input.value) === Number(input.max);
        }),
      )
      .toBe(true);
  });

  test('cross-filters with the scope bar and clears with Escape', async ({ page }) => {
    const scope = page.locator('.scope');
    const ledgerChip = scope.getByRole('button', { name: /账本引擎/ });
    const eastChip = scope.getByRole('button', { name: /华东/ });

    await ledgerChip.click();
    await expect(ledgerChip).toHaveAttribute('aria-pressed', 'true');
    await eastChip.click();
    await expect(eastChip).toHaveAttribute('aria-pressed', 'true');
    await expect(scope.getByRole('button', { name: /清除筛选/ })).toBeVisible();

    // The event grid only shows events matching both dimensions.
    await expect
      .poll(async () => {
        const services = await page.locator('.table__row .col--service').allInnerTexts();
        const regions = await page.locator('.table__row .col--region').allInnerTexts();
        if (services.length === 0) return false;
        return (
          services.every((text) => text.includes('账本引擎')) &&
          regions.every((text) => text.trim() === '华东')
        );
      })
      .toBe(true);

    // Another click on the active chip toggles it off; Escape clears the rest.
    await ledgerChip.click();
    await expect(ledgerChip).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Escape');
    await expect(eastChip).toHaveAttribute('aria-pressed', 'false');
    await expect(scope.getByRole('button', { name: /清除筛选/ })).toHaveCount(0);
  });

  test('opens an event drill-down with tabs and closes it with Escape', async ({ page }) => {
    await page.locator('.table__row').first().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { level: 2 })).toBeVisible();
    await expect(dialog.getByRole('tab', { name: '事件' })).toHaveAttribute('aria-selected', 'true');
    await expect(dialog.getByText('轨迹 ID')).toBeVisible();

    await dialog.getByRole('tab', { name: '服务档案' }).click();
    await expect(dialog.getByRole('tab', { name: '服务档案' })).toHaveAttribute('aria-selected', 'true');
    await expect(dialog.getByText('处置步骤')).toBeVisible({ timeout: 10_000 });
    await expect(dialog.getByText('负责团队')).toBeVisible();

    await dialog.getByRole('tab', { name: /同服务窗口/ }).click();
    await expect(dialog.getByRole('tab', { name: /同服务窗口/ })).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('supports keyboard navigation in the event grid', async ({ page }) => {
    const grid = page.getByRole('grid', { name: '实时事件流' });
    await grid.focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');

    await expect(grid).toHaveAttribute('aria-activedescendant', /event-row-\d+/);
    const activeId = await grid.getAttribute('aria-activedescendant');
    await expect(page.locator(`#${activeId}`)).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(grid).toBeFocused();
  });

  test('toggles the light theme and compact density', async ({ page }) => {
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('button', { name: '切换浅色主题' }).click();
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(page.getByRole('button', { name: '切换深色主题' })).toBeVisible();

    await page.getByRole('button', { name: '切换深色主题' }).click();
    await expect(html).toHaveAttribute('data-theme', 'dark');

    const consoleRoot = page.locator('.console');
    await expect(consoleRoot).toHaveAttribute('data-density', 'comfortable');
    const comfortableHeight = (await page.locator('.table__row').first().boundingBox())?.height ?? 0;

    await page.getByRole('button', { name: '切换为紧凑密度' }).click();
    await expect(consoleRoot).toHaveAttribute('data-density', 'compact');
    await expect
      .poll(async () => (await page.locator('.table__row').first().boundingBox())?.height ?? 0)
      .toBeLessThan(comfortableHeight);

    await page.getByRole('button', { name: '切换为舒适密度' }).click();
    await expect(consoleRoot).toHaveAttribute('data-density', 'comfortable');
  });

  test('shows alerts in the feed and locates a live alert on the timeline', async ({ page }) => {
    test.setTimeout(90_000);

    // Seeded historical alerts are available immediately.
    await expect(page.locator('.feed__item').first()).toBeVisible();
    await expect(page.locator('.feed__item')).toHaveCount(5);

    // The deterministic generator forces an incident in its second 12 s episode,
    // so a live alert with a locatable frame arrives within ~25 s.
    const locate = page.locator('.feed__item .feed__locate').first();
    await expect(locate).toBeVisible({ timeout: 45_000 });
    await locate.click();

    await expect(page.locator(LIVE_PILL)).toContainText('REPLAY');
    await expect(page.locator('.timeline__status')).toContainText('回放');
    await expect(page.getByRole('button', { name: '回到实时' })).toBeEnabled();
  });

  test('keeps alert cards at full height and scrolls the feed once it overflows', async ({ page }) => {
    test.setTimeout(120_000);

    const feed = page.locator('.feed');
    await expect(feed.locator('.feed__item').first()).toBeVisible();

    // Wait until the live stream has produced more alerts than fit in the panel.
    await expect
      .poll(async () => feed.evaluate((node) => node.scrollHeight - node.clientHeight), {
        timeout: 60_000,
      })
      .toBeGreaterThan(0);

    // No card may be compressed: its content has to fit its own box. Cards carry
    // `overflow: hidden` (to clip the severity rail), which zeroes the flex
    // automatic minimum size — without `flex: 0 0 auto` the list squeezes them
    // and clips their content instead of scrolling.
    const clipped = await feed.evaluate(
      (node) =>
        [...node.querySelectorAll('.feed__item')].filter(
          (item) => item.scrollHeight - item.clientHeight > 6,
        ).length,
    );
    expect(clipped).toBe(0);
  });
});
