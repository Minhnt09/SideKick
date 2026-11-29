import { expect, test } from '@playwright/test';
test('hai trang trong cùng browser context mở app', async ({ context, page }) => {
  const second = await context.newPage();
  await page.goto('/');
  await second.goto('/');
  await expect(page.getByRole('heading', { name: 'Lịch AI', exact: true })).toBeVisible();
  await expect(second.getByRole('heading', { name: 'Lịch AI', exact: true })).toBeVisible();
});
