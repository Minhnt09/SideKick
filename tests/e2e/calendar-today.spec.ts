import { expect, test } from '@playwright/test';

test.use({ timezoneId: 'Asia/Ho_Chi_Minh' });

test('qua nửa đêm cập nhật Hôm nay, tuần và Nhập nhanh', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-29T23:55:00+07:00') });
  await page.goto('/');
  const marker = page.locator('.day-heading[aria-current="date"]');
  const selected = page.getByLabel('Ngày đang chọn');
  const quick = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await expect(marker).toHaveAccessibleName(/29\/11\/2026/);
  await quick.fill('7h hôm nay làm báo cáo');
  await quick.press('Enter');
  await expect(page.getByText('Đã xong 0/1', { exact: true })).toBeVisible();

  await page.clock.fastForward(5 * 60 * 1000);
  await expect(marker).toHaveAccessibleName(/30\/11\/2026/);
  await expect(selected).toHaveValue('30/11/2026');
  await expect(page.getByText('Đã xong 0/0', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Tuần trước' }).click();
  await page.getByRole('button', { name: 'Hôm nay', exact: true }).click();
  await expect(selected).toHaveValue('30/11/2026');

  await quick.fill('8h hôm nay đọc sách');
  await quick.press('Enter');
  await expect(page.getByRole('status')).toContainText('30/11/2026');
  await expect(page.getByText('Đã xong 0/1', { exact: true })).toBeVisible();
});

test('focus và visibilitychange cập nhật ngày, giữ ngày đã chọn khác', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-30T18:00:00+07:00') });
  await page.goto('/');
  const marker = page.locator('.day-heading[aria-current="date"]');
  const selected = page.getByLabel('Ngày đang chọn');
  await page.getByRole('button', { name: 'Chọn ngày 04/12/2026' }).click();

  await page.clock.setSystemTime(new Date('2026-12-01T09:00:00+07:00'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(marker).toHaveAccessibleName(/01\/12\/2026/);
  await expect(selected).toHaveValue('04/12/2026');

  await page.clock.setSystemTime(new Date('2026-12-02T09:00:00+07:00'));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(marker).toHaveAccessibleName(/02\/12\/2026/);
  await expect(selected).toHaveValue('04/12/2026');
});
