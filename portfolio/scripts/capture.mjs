/**
 * Portfolio screenshot capture.
 *
 * Usage (from the repository root):
 *   node portfolio/scripts/capture.mjs <app> <baseURL> <outDir>
 *
 *   <app>     console-react | agent-nuxt | admin-vue
 *   <baseURL> e.g. http://127.0.0.1:4179
 *   <outDir>  e.g. portfolio/assets
 *
 * Playwright is resolved from the app's own node_modules (`@playwright/test`
 * is already a dev dependency of every app), so capturing screenshots adds no
 * dependency to the workspace.
 *
 * Each app must already be serving: start it first (dev server or production
 * build), run this script, then stop the server.
 */
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const [, , app, baseURL, outDir] = process.argv;

if (!app || !baseURL || !outDir) {
  console.error('usage: node portfolio/scripts/capture.mjs <app> <baseURL> <outDir>');
  process.exit(1);
}

const require = createRequire(new URL(`../../apps/${app}/package.json`, import.meta.url));
const { chromium } = require('@playwright/test');

const DESKTOP = { width: 1440, height: 900 };
const WALL = { width: 2560, height: 1440 };

/** @type {Record<string, Array<{name: string, viewport?: {width: number, height: number}, fullPage?: boolean, run: (page: import('@playwright/test').Page, base: string) => Promise<void>}>>} */
const flows = {
  'console-react': [
    {
      name: 'console-live',
      viewport: DESKTOP,
      run: async (page, base) => {
        await page.goto(base);
        await page.waitForSelector('.table__row', { timeout: 30_000 });
        // Let the worker stream a few frames so KPIs, charts and the grid are populated.
        await page.waitForTimeout(5_000);
      },
    },
    {
      name: 'console-wall',
      viewport: WALL,
      run: async (page, base) => {
        await page.goto(base);
        await page.waitForSelector('.table__row', { timeout: 30_000 });
        await page.waitForTimeout(5_000);
      },
    },
  ],
  'agent-nuxt': [
    {
      name: 'agent-landing',
      viewport: DESKTOP,
      fullPage: true,
      run: async (page, base) => {
        await page.goto(`${base}/`);
        await page.waitForSelector('h1');
        await page.waitForTimeout(800);
      },
    },
    {
      name: 'agent-chat',
      viewport: DESKTOP,
      run: async (page, base) => {
        await page.goto(`${base}/chat`);
        await page.waitForSelector('.suggestion');
        await page.locator('.suggestion').first().click();
        // Wait for the streamed reply to finish; fall back to a fixed delay.
        await page
          .waitForSelector('article[aria-label*="完成"]', { timeout: 30_000 })
          .catch(() => undefined);
        await page.waitForTimeout(2_000);
      },
    },
    {
      name: 'agent-workflows',
      viewport: DESKTOP,
      run: async (page, base) => {
        await page.goto(`${base}/workflows`);
        await page.waitForTimeout(3_000);
      },
    },
  ],
  'admin-vue': [
    {
      name: 'admin-dashboard',
      viewport: DESKTOP,
      run: async (page, base) => {
        await page.goto(base);
        // The app mounts after the MSW Service Worker starts; wait for real data.
        await page.waitForSelector('.kpi-card', { timeout: 30_000 });
        await page.waitForSelector('.echart canvas', { timeout: 30_000 }).catch(() => undefined);
        await page.waitForTimeout(2_500);
      },
    },
  ],
};

const shots = flows[app];
if (!shots) {
  console.error(`unknown app "${app}" — expected one of: ${Object.keys(flows).join(', ')}`);
  process.exit(1);
}

await mkdir(outDir, { recursive: true });

const browser = await chromium.launch();
try {
  for (const shot of shots) {
    const context = await browser.newContext({
      viewport: shot.viewport ?? DESKTOP,
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    try {
      await shot.run(page, baseURL);
      const file = path.join(outDir, `${shot.name}.png`);
      await page.screenshot({ path: file, fullPage: shot.fullPage ?? false });
      console.log(`captured ${file}`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
