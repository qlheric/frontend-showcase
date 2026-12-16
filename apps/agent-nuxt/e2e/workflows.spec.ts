import { expect, test } from '@playwright/test';

/**
 * Workflow canvas (@xyflow/vue): default graph, run simulation with branch
 * skipping, node inspector edits and palette add / reset.
 *
 * Runs against the production Nitro build started by `playwright.config.ts`
 * (Playwright Chromium is installed in this workspace).
 */
test.describe('Forge workflow canvas', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/workflows');
    await expect(page.locator('.wf-node')).toHaveCount(7);
  });

  test('runs the default graph: passing branch executes, review branch is skipped', async ({
    page,
  }) => {
    await expect(page.locator('.workflow-head__stats')).toContainText('7 节点');
    await expect(page.locator('.workflow-head__stats')).toContainText('6 连线');
    await expect(page.locator('.workflow-head__stats')).toContainText('可以运行');

    await page.getByRole('button', { name: '运行模拟' }).click();

    const inspector = page.locator('.inspector');
    await expect(inspector.getByText('已完成', { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(inspector.locator('.trace__item')).toHaveCount(7);
    await expect(inspector.locator('.trace__item--skipped')).toHaveCount(2);
    await expect(inspector.locator('.trace__item')).toContainText([
      '接收工单',
      '检索知识库',
      '生成回复',
      '质量校验',
      '发送回复',
      '记录复核工单',
      '输出复核结果',
    ]);

    await expect(inspector.locator('.trace')).toContainText('置信度 0.88 ≥ 阈值 0.80 → 通过');
    await expect(inspector.locator('.trace')).toContainText('未满足上游分支条件，已跳过');

    await expect(page.locator('.wf-node--success')).toHaveCount(5);
    await expect(page.locator('.wf-node--skipped')).toHaveCount(2);
  });

  test('edits the condition threshold in the inspector and routes the review branch', async ({
    page,
  }) => {
    const inspector = page.locator('.inspector');

    // Selecting a node opens the inspector form.
    await page.locator('.wf-node', { hasText: '质量校验' }).click();
    await expect(inspector.getByRole('heading', { name: '节点检查器' })).toBeVisible();
    await expect(inspector.locator('input').first()).toHaveValue('质量校验');
    await expect(inspector).toContainText('条件校验');

    const threshold = inspector.getByRole('combobox');
    await expect(threshold).toContainText('0.80');
    await threshold.click();
    await page.getByRole('option', { name: '0.95', exact: true }).click();
    await expect(threshold).toContainText('0.95');

    await page.getByRole('button', { name: '运行模拟' }).click();
    await expect(inspector.getByText('已完成', { exact: true })).toBeVisible({ timeout: 20_000 });

    await expect(inspector.locator('.trace')).toContainText('置信度 0.88 < 阈值 0.95 → 需人工复核');
    await expect(inspector.locator('.trace')).toContainText('已调用工具 send_webhook · 返回 200 OK');
    await expect(inspector.locator('.trace__item--skipped')).toHaveCount(1);
    await expect(page.locator('.wf-node--success')).toHaveCount(6);
    await expect(page.locator('.wf-node--skipped')).toHaveCount(1);
  });

  test('adds a node from the palette, flags it as unconnected and resets the graph', async ({
    page,
  }) => {
    await page.getByRole('button', { name: '添加工具调用节点' }).click();
    await expect(page.locator('.wf-node')).toHaveCount(8);
    await expect(page.locator('.workflow-head__stats')).toContainText('8 节点');

    const inspector = page.locator('.inspector');
    await expect(inspector.locator('.issues__item')).toHaveCount(1);
    await expect(inspector.locator('.issues__item')).toContainText('尚未连接到流程中');
    await expect(page.locator('.workflow-head__stats')).toContainText('1 条提醒');

    // The newly added node is selected, so the inspector shows its form.
    await expect(inspector.getByRole('heading', { name: '节点检查器' })).toBeVisible();
    await expect(inspector.locator('input').first()).toHaveValue('调用工具');
    await expect(inspector).toContainText('工具调用');

    await page.getByRole('button', { name: '重置示例' }).click();
    await expect(page.locator('.wf-node')).toHaveCount(7);
    await expect(page.locator('.workflow-head__stats')).toContainText('可以运行');
    await expect(inspector.locator('.issues__item')).toHaveCount(0);
    await expect(inspector.getByText('点击画布中的节点查看与编辑属性')).toBeVisible();
  });
});
