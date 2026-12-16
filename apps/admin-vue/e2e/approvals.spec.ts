import { expect, test } from '@playwright/test';
import { openApp, switchRole } from './helpers';

test.describe('Approvals — schema-driven form & RBAC', () => {
  test('opens an invalid pending request and overrides policy with a comment', async ({ page }) => {
    await openApp(page, '/approvals');
    await expect(page.getByRole('heading', { level: 1, name: 'Approvals' })).toBeVisible();

    const row = page.getByRole('row').filter({ hasText: 'APR-2026-0113' });
    await expect(row).toBeVisible();
    await row.click();

    await expect(page).toHaveURL(/\/approvals\/APR-2026-0113$/);
    await expect(page.locator('.detail-head__id')).toHaveText('APR-2026-0113');
    await expect(page.locator('.form-status')).toContainText(/item\(s\) to fix/);

    // Approve is blocked while the form is invalid; override is available to admins.
    const approve = page.getByRole('button', { name: 'Approve', exact: true });
    await expect(approve).toBeDisabled();
    await expect(
      page.getByRole('button', { name: 'Override policy & approve' }),
    ).toBeEnabled();

    await page.getByRole('button', { name: 'Override policy & approve' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Override policy and approve?');

    const confirm = dialog.getByRole('button', { name: 'Override & approve' });
    await expect(confirm).toBeDisabled();

    // Too-short comment surfaces the validation error after blur and keeps confirm disabled.
    const commentBox = dialog.getByLabel('Comment');
    await commentBox.fill('ab');
    await commentBox.blur();
    await expect(dialog).toContainText('at least 4 characters');
    await expect(confirm).toBeDisabled();

    await commentBox.fill('Approved with CFO exception on file');
    await expect(confirm).toBeEnabled();
    await confirm.click();

    await expect(page.getByText('Request approved')).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(page.locator('.detail-head')).toContainText('Approved');
    await expect(
      page.getByText('This request has already been decided and is read-only.'),
    ).toBeVisible();
    await expect(page.locator('.audit-list')).toContainText('Overrode policy & approved');
  });

  test('auditor sees disabled decision buttons with an explanatory tooltip', async ({ page }) => {
    await openApp(page, '/approvals/APR-2026-0113');
    await expect(page.locator('.detail-head__id')).toHaveText('APR-2026-0113');

    await switchRole(page, 'Auditor');
    await expect(page.getByRole('combobox', { name: 'Switch role' })).toContainText('Auditor');
    await expect(page).toHaveURL(/\/approvals\/APR-2026-0113$/);

    for (const permission of ['approvals.approve', 'approvals.reject', 'approvals.override']) {
      const gate = page.locator(`.permission-gate[data-permission="${permission}"]`);
      await expect(gate).toBeVisible();
      await expect(gate).toHaveAttribute('title', /Auditor/);
      await expect(gate.getByRole('button')).toBeDisabled();
    }

    await expect(
      page.locator('.permission-gate[data-permission="approvals.approve"]'),
    ).toHaveAttribute('title', /Approve requests/);
  });
});
