import { expect, test } from '@playwright/test';

for (const width of [390, 1440]) {
  test(`nhập trái hiện ngay bên phải, Enter và tự lưu không trùng ở ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1100 });
    await page.goto('/note');
    if (width < 1024) await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
    const editor = page.locator('.note-editor');
    const list = page.locator('.notes-sidebar');
    await expect(editor.getByLabel('Tên', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '+ Ghi chú', exact: true })).toBeVisible();
    await expect(list.getByLabel('Tìm ghi chú')).not.toBeVisible();
    await editor.getByLabel('Tên', { exact: true }).fill('Ghi chú trực tiếp');
    await editor.getByLabel('Nội dung', { exact: true }).fill('Dòng đầu tiên');
    await expect(list.locator('.note-row')).toHaveCount(1);
    await expect(list.locator('.note-preview')).toHaveText('Dòng đầu tiên');
    await editor.getByLabel('Nội dung', { exact: true }).press('End');
    await editor.getByLabel('Nội dung', { exact: true }).press('Enter');
    await editor.getByLabel('Nội dung', { exact: true }).pressSequentially('Dòng tiếp theo');
    await expect(list.locator('.note-preview')).toHaveText('Dòng đầu tiên\nDòng tiếp theo');
    await expect(editor.locator('.note-editor-toolbar')).toContainText('Đã lưu');
    await expect(editor.getByLabel('Nội dung', { exact: true })).toHaveValue('Dòng đầu tiên\nDòng tiếp theo');
    await editor.getByLabel('Tên', { exact: true }).press('Enter');
    await expect(list.locator('.note-row')).toHaveCount(1);
    await page.reload();
    await expect(list.locator('.note-preview')).toHaveText('Dòng đầu tiên\nDòng tiếp theo');
    await expect(list.locator('.note-row')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('nhập nội dung không cần tiêu đề, thêm mới lưu ghi chú trước và chỉnh sửa không tạo bản sao', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/note');
  await page.getByLabel('Nội dung', { exact: true }).fill('Ý tưởng vừa nghĩ ra\nChi tiết ý tưởng');
  await expect(page.locator('.note-row strong')).toHaveText('Ý tưởng vừa nghĩ ra');
  await page.locator('.note-editor').getByRole('button', { name: '+ Ghi chú' }).click();
  await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('');
  await expect(page.locator('.note-row')).toHaveCount(1);
  await page.getByLabel('Tên', { exact: true }).fill('Ghi chú thứ hai');
  await page.getByLabel('Tên', { exact: true }).press('Enter');
  await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
  await expect(page.locator('.note-row')).toHaveCount(2);
  await page.locator('.note-open').filter({ hasText: 'Ý tưởng vừa nghĩ ra' }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Ý tưởng đã bổ sung');
  await page.getByRole('button', { name: 'Lưu ngay' }).click();
  await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
  await expect(page.locator('.note-row')).toHaveCount(2);
  await page.reload();
  await expect(page.locator('.note-row')).toHaveCount(2);
  await expect(page.locator('.notes-sidebar')).toContainText('Ý tưởng đã bổ sung');
});

test('lỗi ghi giữ nội dung xem ngay; thử lại lưu đúng một ghi chú', async ({ page }) => {
  await page.goto('/note');
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    let failed = false;
    IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore['put']>) {
      if (this.name === 'notes' && !failed) { failed = true; throw new Error('Lỗi lưu thử nghiệm'); }
      return put.apply(this, args);
    };
  });
  await page.getByLabel('Tên', { exact: true }).fill('Giữ bản nháp khi lỗi');
  await page.getByLabel('Nội dung', { exact: true }).fill('Nội dung phải còn nguyên');
  await expect(page.getByRole('alert')).toContainText('Lỗi lưu thử nghiệm');
  await expect(page.locator('.notes-sidebar .note-preview')).toHaveText('Nội dung phải còn nguyên');
  await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('Nội dung phải còn nguyên');
  await page.getByRole('button', { name: 'Lưu ngay' }).click();
  await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
  await page.reload();
  await expect(page.locator('.note-row')).toHaveCount(1);
  await expect(page.locator('.note-preview')).toHaveText('Nội dung phải còn nguyên');
});
