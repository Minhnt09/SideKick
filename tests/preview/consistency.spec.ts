import { test, expect } from '@playwright/test';
import {
  fixtureAccounts,
  stagingKeys,
  grantPreviewAccess,
  login,
  addNote,
  synced,
  retry,
} from './helpers';
test('two sessions retain both conflict versions and receive remote deletion', async ({
  page,
  context,
  browser,
}) => {
  const fixtures = fixtureAccounts(stagingKeys());
  let other: Awaited<ReturnType<typeof browser.newContext>> | undefined;
  try {
    const a = await fixtures.create();
    await grantPreviewAccess(context);
    await login(page, a);
    await addNote(page, 'Chung');
    await synced(page);
    other = await browser.newContext({ serviceWorkers: 'block' });
    await grantPreviewAccess(other);
    const second = await other.newPage();
    await login(second, a);
    await second.getByRole('button', { name: 'Note', exact: true }).click();
    await page.getByRole('button', { name: 'Sửa', exact: true }).click();
    await page.getByLabel('Nội dung', { exact: true }).fill('Bản sửa A');
    await second.getByRole('button', { name: 'Sửa', exact: true }).click();
    await second.getByLabel('Nội dung', { exact: true }).fill('Bản sửa B');
    await second.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
    await expect(second.locator('.notice [role=status]')).toContainText('Đã lưu thay đổi');
    await synced(second);
    await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Xử lý xung đột' })).toBeVisible();
    await page.getByText('Bản trên máy chủ', { exact: true }).click();
    await expect(page.getByRole('region', { name: 'Xử lý xung đột' })).toContainText('Bản sửa B');
    await page.getByText('Bản sửa trên thiết bị này', { exact: true }).click();
    await expect(page.getByRole('region', { name: 'Xử lý xung đột' })).toContainText('Bản sửa A');
    page.on('dialog', (dialog) => dialog.accept());
    await page
      .getByRole('button', { name: 'Giữ toàn bộ bản sửa trên máy, tạo lại nếu đã xóa' })
      .click();
    await synced(page);
    await retry(second);
    // The button starts asynchronously behind the browser lock; the prior "synced"
    // label alone does not prove that this pull has received the resolved revision.
    await expect(
      second
        .getByRole('region', { name: 'Danh sách ghi chú', exact: true })
        .getByRole('region', { name: 'Danh sách', exact: true }),
    ).toContainText('Bản sửa A', { timeout: 20000 });
    await synced(second);
    await second.getByText('Tùy chọn ghi chú', { exact: true }).click();
    await second.getByRole('button', { name: 'Xóa', exact: true }).click();
    await expect(second.locator('.notice [role=status]')).toContainText('Đã xóa');
    await synced(second);
    await retry(page);
    await synced(page);
    await expect(
      page
        .getByRole('region', { name: 'Danh sách ghi chú', exact: true })
        .getByRole('region', { name: 'Danh sách', exact: true })
        .getByText('Chung', { exact: true }),
    ).toHaveCount(0);
  } finally {
    if (other) await other.close();
    await fixtures.cleanup();
  }
});
