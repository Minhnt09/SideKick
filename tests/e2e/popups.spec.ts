import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });

test('Cuộn biểu mẫu vẫn thấy nút đóng, chạm ngoài giữ xác nhận bỏ thay đổi', async ({ page }) => {
  await page.goto('/chi-tieu');
  const add = page.getByRole('button', { name: '+ Thêm khoản chi', exact: true }).first();
  await add.tap();
  const form = page.locator('.record-editor');
  const close = form.getByRole('button', { name: 'Đóng biểu mẫu' });
  await form.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect(close).toBeInViewport({ ratio: 1 });
  await close.tap();
  await expect(form).toBeHidden();
  await add.tap();
  const title = form.getByLabel('Nội dung', { exact: true });
  await title.fill('Ăn trưa');
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.touchscreen.tap(5, 200);
  await expect(title).toHaveValue('Ăn trưa');
  page.once('dialog', (dialog) => dialog.accept());
  await page.touchscreen.tap(5, 200);
  await expect(form).toBeHidden();
});

test('Chạm ngoài đóng tìm kiếm và nhập giao dịch', async ({ page }) => {
  await page.goto('/chi-tieu');
  for (const trigger of [
    page.locator('.find-trigger'),
    page.getByRole('button', { name: /Quét ảnh & dán chữ/ }).first(),
  ]) {
    await trigger.tap();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toBeVisible();
    await page.touchscreen.tap(4, 200);
    await expect(dialog).toBeHidden();
  }
});

test('Chưa xếp lịch mở popup, ghim nút đóng và giữ nháp thêm nhanh', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 420 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Chưa xếp lịch', exact: true }).tap();
  const quick = page.getByLabel('Tên việc mới');
  await quick.fill('Nháp thêm nhanh');
  const add = page.getByRole('button', { name: '+ Thêm việc', exact: true });
  const form = page.locator('.record-editor');
  const close = form.getByRole('button', { name: 'Đóng biểu mẫu' });
  await add.tap();
  await expect(form).toHaveCSS('position', 'fixed');
  await expect(form).toBeInViewport({ ratio: 1 });
  await expect(form.getByLabel('Xếp lịch', { exact: true })).not.toBeChecked();
  await form.evaluate((el) => (el.scrollTop = el.scrollHeight));
  expect(await form.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await expect(close).toBeInViewport({ ratio: 1 });
  await close.tap();
  await expect(form).toBeHidden();
  await add.tap();
  await expect(close).toBeVisible();
  await page.touchscreen.tap(5, 220);
  await expect(form).toBeHidden();
  await expect(quick).toHaveValue('Nháp thêm nhanh');
});
