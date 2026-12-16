import { expect, test } from '@playwright/test';

/**
 * Chat workbench: Nitro BFF SSE streaming, tool-call cards, sanitized Shiki
 * markdown, regeneration, persistence and the raw SSE contract.
 *
 * Runs against the production Nitro build started by `playwright.config.ts`
 * with NUXT_MOCK_SPEED=0 (Playwright Chromium is installed in this workspace).
 */
test.describe('Forge chat workbench', () => {
  test('streams a tool-using reply, highlights markdown and regenerates', async ({ page }) => {
    await page.goto('/chat');

    await expect(page.getByRole('heading', { name: '今天想让 Forge 做什么？' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: '输入消息' })).toBeVisible();

    await page
      .getByRole('textbox', { name: '输入消息' })
      .fill('帮我设计一个工单分流工作流：先检索知识库，再由 LLM 生成草稿并给出置信度。');
    await page.getByRole('button', { name: '发送消息' }).click();

    const assistant = page.getByRole('article', { name: 'Forge 回复，完成' });
    await expect(assistant).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('article', { name: '用户消息' })).toBeVisible();

    // Tool calls render as expandable cards; expanding reveals args and result.
    const toolCard = assistant.locator('.tool-call').first();
    await expect(toolCard).toBeVisible();
    const toggle = toolCard.locator('button.tool-call__toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toolCard.locator('.tool-call__panel')).toContainText('参数');
    await expect(toolCard.locator('.tool-call__panel')).toContainText('结果');

    // Markdown is rendered and fenced code is highlighted by Shiki client-side.
    const markdown = assistant.locator('.markdown');
    await expect(markdown.locator('h2').first()).toBeVisible();
    await expect(markdown.locator('table').first()).toBeVisible();
    await expect(markdown.locator('pre.shiki').first()).toBeVisible({ timeout: 20_000 });
    // Rendered output must not contain executable script elements from content.
    await expect(markdown.locator('script')).toHaveCount(0);

    // Usage, seed and duration metadata are shown once the run completes.
    await expect(assistant.locator('.msg__meta')).toContainText('tokens');
    await expect(assistant.locator('.msg__meta')).toContainText('seed');

    // Regenerate replaces the reply and bumps the attempt counter.
    await page.getByRole('button', { name: '重新生成这条回复' }).click();
    await expect(page.getByRole('article', { name: 'Forge 回复，完成' })).toBeVisible({
      timeout: 20_000,
    });
    await expect(assistant.locator('.msg__attempt')).toContainText('第 2 次生成');

    // Conversation list and messages persist across a reload (localStorage).
    await expect(page.locator('.sidebar__link')).toHaveCount(1);
    await expect(page.locator('.sidebar__link')).toContainText('帮我设计一个工单分流工作流');
    await page.reload();
    await expect(page.locator('.msg__user-text')).toContainText('帮我设计一个工单分流工作流');
    await expect(page.getByRole('article', { name: 'Forge 回复，完成' })).toBeVisible();
    await expect(page.locator('.msg__attempt')).toContainText('第 2 次生成');
  });

  test('starts a new conversation from the sidebar and switches back', async ({ page }) => {
    await page.goto('/chat');

    // Send via a suggestion chip (no typing required).
    await page.locator('.suggestion').first().click();
    await expect(page.getByRole('article', { name: 'Forge 回复，完成' })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.locator('.sidebar__link')).toHaveCount(1);
    const firstTitle = (await page.locator('.sidebar__link .sidebar__item-title').first().innerText()).trim();

    await page.getByRole('button', { name: '新建对话' }).click();
    await expect(page.getByRole('heading', { name: '今天想让 Forge 做什么？' })).toBeVisible();
    await expect(page.locator('.sidebar__link')).toHaveCount(2);

    // Switch back to the earlier conversation and confirm its messages return.
    await page.locator('.sidebar__link', { hasText: firstTitle }).click();
    await expect(page.getByRole('article', { name: 'Forge 回复，完成' })).toBeVisible();
    await expect(page.locator('.msg__user-text')).toBeVisible();
    await expect(page.locator('.chat-topbar__title')).toHaveText(firstTitle);
  });

  test('POST /api/chat/stream speaks deterministic SSE and rejects invalid input', async ({
    request,
  }) => {
    const payload = {
      conversationId: 'conv_e2e',
      seed: 42,
      messages: [{ role: 'user', content: '帮我设计一个工作流' }],
    };

    const response = await request.post('/api/chat/stream', { data: payload });
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/event-stream');
    expect(response.headers()['cache-control']).toContain('no-cache');

    const body = await response.text();
    for (const name of ['run_start', 'tool_start', 'tool_end', 'token', 'done']) {
      expect(body).toContain(`event: ${name}`);
    }
    expect(body).toContain('"provider":"mock"');
    expect(body).toContain('"seed":42');
    expect(body).toContain('"conversationId":"conv_e2e"');
    expect(body).toContain('"finishReason":"stop"');

    // Same request → byte-identical event stream (deterministic mock).
    const repeat = await request.post('/api/chat/stream', { data: payload });
    expect(await repeat.text()).toBe(body);

    // The last message must be a user turn; otherwise 400.
    const empty = await request.post('/api/chat/stream', { data: { messages: [] } });
    expect(empty.status()).toBe(400);
    const assistantLast = await request.post('/api/chat/stream', {
      data: { messages: [{ role: 'assistant', content: '上一轮回复' }] },
    });
    expect(assistantLast.status()).toBe(400);
  });
});
