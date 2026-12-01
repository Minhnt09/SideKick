import { test, expect } from '@playwright/test';

test('a ready update is reachable inside the modal and reload does not retain the password', async ({
  page,
}) => {
  await page.goto('/');
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 30000 })
    .toBe(true);
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByLabel('Email', { exact: true }).fill('ui@example.test');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Never-Store-This-Password-394!');
  // Deliver the same public worker event used by Angular, without replacing application services.
  await page.evaluate(() =>
    navigator.serviceWorker.dispatchEvent(
      new MessageEvent('message', {
        data: {
          type: 'VERSION_READY',
          currentVersion: { hash: 'previous' },
          latestVersion: { hash: 'next' },
        },
      }),
    ),
  );
  const update = page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cập nhật SideKick', exact: true });
  await expect(update).toBeVisible();
  await expect(update).toBeEnabled();
  await expect(page.getByRole('dialog')).toContainText('nhập lại mật khẩu');
  await Promise.all([page.waitForEvent('load'), update.click()]);
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveValue('');
});
