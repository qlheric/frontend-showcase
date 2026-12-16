import { defineConfig, devices } from '@playwright/test';

/**
 * E2E configuration.
 *
 * Browsers: `pnpm exec playwright install chromium` (set
 * `PLAYWRIGHT_DOWNLOAD_HOST=https://npmmirror.com/mirrors/playwright` when the
 * default CDN is unreachable).
 *
 * The suite starts its own dev server on `E2E_PORT` (default 5274) and never
 * reuses an already-listening server: reusing a foreign process on the port
 * silently tests the wrong application instead of failing.
 */
const PORT = Number(process.env.E2E_PORT ?? 5274);
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'chromium-desktop',
      testIgnore: /wall\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: 'chromium-wall',
      testMatch: /wall\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 2560, height: 1440 },
      },
    },
  ],
  webServer: {
    // `pnpm exec vite` (not `pnpm run dev -- …`): pnpm forwards the `--`
    // separator to Vite as a positional argument and the flags are ignored.
    command: `pnpm exec vite --port ${PORT} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
