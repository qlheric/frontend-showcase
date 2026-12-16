import { expect, test } from '@playwright/test';

/**
 * Landing page: SSR output, SEO metadata, structured data, sitemap/robots and
 * the public chat config endpoint.
 *
 * Runs against the production Nitro build started by `playwright.config.ts`
 * (Playwright Chromium is installed in this workspace).
 */
test.describe('Forge landing & SEO', () => {
  test('SSR HTML already contains hero copy, meta tags and FAQ JSON-LD', async ({ request }) => {
    const response = await request.get('/');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/html');

    const html = await response.text();
    // Server-rendered content (not an empty SPA shell).
    expect(html).toContain('把 Agent 的每一步');
    expect(html).toContain('六件事，一件不糊弄');
    expect(html).toContain('常见问题');
    expect(html).toMatch(/<h1[^>]*id="hero-title"/);

    // SEO metadata managed by useSeoMeta / useHead.
    expect(html).toContain('rel="canonical"');
    expect(html).toContain('https://forge-agent.showcase.example/');
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:image"');
    expect(html).toContain('name="twitter:card"');
    expect(html).toContain('name="description"');

    // nuxt-schema-org FAQPage structured data.
    expect(html).toContain('application/ld+json');
    expect(html).toContain('FAQPage');
    expect(html).toContain('这个演示会调用真实的大模型吗？');
  });

  test('renders hero, features, lifecycle, FAQ and navigates to the workbench', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toContainText('把 Agent 的每一步');
    await expect(page.locator('.feature')).toHaveCount(6);
    await expect(page.locator('.lifecycle__step')).toHaveCount(4);
    await expect(page.getByRole('heading', { name: '常见问题' })).toBeVisible();
    await expect(page.locator('details.faq')).toHaveCount(3);
    await expect(page.locator('details.faq').first()).toHaveAttribute('open', '');
    await expect(page.locator('.env-table [role="row"]')).toHaveCount(6);

    await page.getByRole('link', { name: /进入对话工作台/ }).click();
    await expect(page).toHaveURL(/\/chat$/);
    await expect(page.getByRole('textbox', { name: '输入消息' })).toBeVisible();

    await page.getByRole('link', { name: '工作流' }).first().click();
    await expect(page).toHaveURL(/\/workflows$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('把 Agent 流程搬上画布');
  });

  test('serves sitemap.xml and robots.txt for the configured site URL', async ({ request }) => {
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    const sitemapBody = await sitemap.text();
    expect(sitemapBody).toContain('https://forge-agent.showcase.example');
    expect(sitemapBody).toContain('/chat');
    expect(sitemapBody).toContain('/workflows');

    const robots = await request.get('/robots.txt');
    expect(robots.status()).toBe(200);
    const robotsBody = await robots.text();
    expect(robotsBody).toContain('Disallow: /api/');
    expect(robotsBody).toContain('Sitemap: https://forge-agent.showcase.example/sitemap.xml');
  });

  test('exposes the mock provider via GET /api/chat/config without secrets', async ({ request }) => {
    const response = await request.get('/api/chat/config');
    expect(response.status()).toBe(200);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toEqual({
      provider: 'mock',
      model: 'forge-mock-1',
      deterministic: true,
      streaming: 'sse',
      tools: true,
    });
    expect(JSON.stringify(body)).not.toMatch(/apiKey|api_key|secret|token/i);
  });
});
