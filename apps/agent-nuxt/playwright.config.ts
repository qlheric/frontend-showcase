import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

/**
 * E2E configuration for Forge · Agent 工作台.
 *
 * Playwright Chromium is installed in this workspace. Build first, then run:
 *   pnpm --filter @showcase/agent-nuxt run build
 *   pnpm --filter @showcase/agent-nuxt run test:e2e
 *
 * The tests run against the production Nitro build with `NUXT_MOCK_SPEED=0`
 * so the seeded mock LLM streams deterministically and instantly.
 *
 * `reuseExistingServer: false` is deliberate: the suite always boots its own
 * server on `PORT` from the current `.output` build. If something else already
 * occupies the port, Playwright fails fast instead of silently testing a
 * foreign (possibly stale) server.
 */
const PORT = Number(process.env.E2E_PORT ?? 4173);
const HOST = '127.0.0.1';
const baseURL = `http://${HOST}:${PORT}`;
const appDir = fileURLToPath(new URL('.', import.meta.url));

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
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  webServer: {
    command: 'node .output/server/index.mjs',
    cwd: appDir,
    url: `${baseURL}/api/chat/config`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      HOST,
      PORT: String(PORT),
      NITRO_HOST: HOST,
      NITRO_PORT: String(PORT),
      NUXT_MOCK_SPEED: '0',
    },
  },
});
