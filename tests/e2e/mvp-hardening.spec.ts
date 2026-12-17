import { expect, test } from '@playwright/test';
test('500 ký tự có mô tả; paste 5.000 bị từ chối có lỗi, giữ nháp và chưa ghi', async ({
  page,
}) => {
  await page.goto('/');
  const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await expect(input).toHaveAttribute('maxlength', '500');
  await expect(page.locator('#quick-limit')).toContainText('500');
  await input.fill('Thêm việc bản nháp');
  await input.evaluate((node) => {
    const clipboard = new DataTransfer();
    clipboard.setData('text', 'a'.repeat(5000));
    node.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: clipboard, bubbles: true, cancelable: true }),
    );
  });
  await expect(
    page.getByRole('region', { name: 'Thanh Nhập nhanh' }).getByRole('alert'),
  ).toContainText('500');
  await expect(input).toHaveValue('Thêm việc bản nháp');
  await expect(page.getByRole('status')).toHaveCount(0);
  await page.getByRole('button', { name: 'Công việc', exact: true }).click();
  await expect(page.locator('.record')).toHaveCount(0);
});
test('HTML và emoji hiển thị nguyên chữ, không tạo phần tử HTML', async ({ page }) => {
  await page.goto('/');
  const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  const title = '<img src=x onerror="document.body.dataset.hacked=1"> 📚';
  await input.fill('Thêm việc ' + title);
  await input.press('Enter');
  await page.getByRole('button', { name: 'Công việc', exact: true }).click();
  await expect(page.locator('.record .title textarea')).toHaveValue(title);
  await expect(page.locator('.record img')).toHaveCount(0);
  expect(await page.locator('body').getAttribute('data-hacked')).toBeNull();
});
