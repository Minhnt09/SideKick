import { test, expect, type Page } from '@playwright/test';
async function save(page: Page) {
  if (await page.getByRole('button', { name: 'Lưu ngay', exact: true }).count()) {
    await page.getByRole('button', { name: 'Lưu ngay', exact: true }).click();
    await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
    await page.getByRole('button', { name: 'Quay lại danh sách' }).click();
  } else await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/, exact: true }).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
}
async function note(page: Page, title: string, body: string) {
  await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill(title);
  await page.getByLabel('Nội dung', { exact: true }).fill(body);
  await save(page);
}
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-30T12:00:00+07:00'));
  await page.goto('/');
});
test('bảng 7 nhóm đúng tháng/ngày, đổi tháng; sửa tiền/nhóm/ngày/xóa/Hoàn tác cập nhật', async ({
  page,
}) => {
  await page.goto('/chi-tieu?finance=classic');
  await page.getByRole('button', { name: '+ Thêm khoản chi' }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Ăn cơm');
  await page.getByLabel('Số tiền VND').fill('40000');
  await page.getByLabel('Nhóm', { exact: true }).selectOption('food');
  await save(page);
  const summary = page.getByRole('region', { name: 'Tổng chi theo nhóm' });
  await expect(summary.locator('tbody tr')).toHaveCount(7);
  await expect(summary.locator('[data-category="food"]')).toContainText('40.000');
  await expect(summary.locator('tfoot')).toContainText('40.000');
  const month = await page.locator('.expense-month').boundingBox(),
    table = await summary.boundingBox();
  expect(month && table && table.y >= month.y + month.height).toBeTruthy();
  await page.getByRole('button', { name: 'Sửa', exact: true }).click();
  await page.getByLabel('Số tiền VND').fill('50000');
  await page.getByLabel('Nhóm', { exact: true }).selectOption('other');
  await save(page);
  await expect(summary.locator('[data-category="other"]')).toContainText('50.000');
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(summary.locator('[data-category="food"]')).toContainText('40.000');
  await page.getByRole('button', { name: 'Sửa', exact: true }).click();
  await page.getByLabel('Ngày', { exact: true }).fill('01/12/2026');
  await save(page);
  await expect(summary.locator('tfoot td')).toHaveText('0 đ');
  await page.getByLabel('Ngày đang chọn', { exact: true }).fill('01/12/2026');
  await expect(summary.getByRole('heading')).toContainText('12/2026');
  await expect(summary.locator('tfoot')).toContainText('40.000');
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(summary.locator('tfoot td')).toHaveText('0 đ');
  await page.getByLabel('Ngày đang chọn', { exact: true }).fill('30/11/2026');
  await page.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(summary.locator('tfoot td')).toHaveText('0 đ');
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(summary.locator('tfoot')).toContainText('40.000');
  await page.getByRole('button', { name: 'Tháng sau' }).click();
  await expect(summary.getByRole('heading')).toContainText('12/2026');
  await page.getByRole('button', { name: 'Tháng trước' }).click();
  await expect(summary.getByRole('heading')).toContainText('11/2026');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.expense-week')).toHaveCount(0);
  await page.locator(".month-day").first().click();
  const list = await page.getByRole('region', { name: 'Danh sách', exact: true }).boundingBox(),
    small = await summary.boundingBox();
  expect(list && small && small.y >= list.y + list.height).toBeTruthy();
});
test('tracking ổn định: tích bằng bàn phím giữ focus, node và scroll; đổi dữ liệu/tuần không NG0956', async ({
  page,
}) => {
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('NG0956')) warnings.push(message.text());
  });
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Việc bàn phím');
  await page.getByLabel('Giờ bắt đầu').fill('10:00');
  await page.getByLabel('Giờ kết thúc').fill('12:00');
  await save(page);
  await page.locator('.task-check').scrollIntoViewIfNeeded();
  await page.locator('.task-check').focus();
  const scroll = await page.locator('.calendar-scroll').evaluate((el) => el.scrollTop);
  const original = await page.locator('.task-check').elementHandle();
  if (!original) throw new Error('Thiếu ô tích');
  await page.keyboard.press('Enter');
  await expect(page.locator('.calendar-task')).toHaveClass(/completed/);
  await expect(page.locator('.task-check')).toBeFocused();
  expect(await page.locator('.calendar-scroll').evaluate((el) => el.scrollTop)).toBe(scroll);
  expect(await original.evaluate((el) => el.isConnected && el === document.activeElement)).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.calendar-task')).not.toHaveClass(/completed/);
  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  await page.getByRole('button', { name: 'Tháng sau' }).click();
  await page.getByRole('button', { name: 'Tháng trước' }).click();
  await page.getByRole('button', { name: 'Việc có lịch', exact: true }).click();
  expect(warnings).toEqual([]);
});
for (const width of [390, 1440])
  test('Note đủ luồng ở ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const range = await page.getByLabel('Tuần đang xem').textContent();
    const date = await page.getByLabel('Ngày đang chọn', { exact: true }).inputValue();
    await page.getByRole('button', { name: 'Note', exact: true }).click();
    await expect(page.getByText('Chưa có ghi chú', { exact: true })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Nhập nhanh', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Nhập nhanh', exact: true })).toHaveCount(0);
    await note(page, 'Họp nhóm', 'Đọc báo cáo\nChecklist tự gõ');
    await page.clock.setFixedTime(new Date('2026-12-01T12:00:00+07:00'));
    await note(page, 'Học dịch vụ', 'Cấu hình hệ thống');
    await expect(page.locator('.note-row strong')).toHaveText(['Học dịch vụ', 'Họp nhóm']);
    await expect(page.locator('.note-row time').first()).toContainText('01/12/2026');
    await page.locator('.note-search-tools').evaluate(node => (node as HTMLDetailsElement).open = true);
    await page.getByLabel('Tìm ghi chú').fill('DOC BAO CAO');
    await expect(page.locator('.note-row strong')).toHaveText(['Họp nhóm']);
    await page.locator('.note-search-tools').evaluate(node => (node as HTMLDetailsElement).open = true);
    await page.getByLabel('Tìm ghi chú').fill('khongtimthay');
    await expect(page.getByText('Không tìm thấy ghi chú', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Xóa từ khóa' }).click();
    await page.locator('.note-open').filter({ hasText: 'Họp nhóm' }).click();
    await expect(page.getByLabel('Tên', { exact: true })).toHaveAttribute('maxlength', '120');
    await expect(page.getByLabel('Nội dung', { exact: true })).toHaveAttribute(
      'maxlength',
      '50000',
    );
    if (width === 390) {
      const box = await page.locator('.note-editor').boundingBox();
      expect(box?.width).toBeLessThanOrEqual(390);
      await expect(page.locator('.notes-sidebar')).toBeVisible();
    } else {
      const left = await page.locator('.notes-sidebar').boundingBox(),
        right = await page.locator('.note-editor').boundingBox();
      expect(left && right && left.x >= right.x + right.width).toBeTruthy();
    }
    await page.getByLabel('Nội dung', { exact: true }).fill('Bản nháp mới');
    await page.getByRole('button', { name: 'Quay lại danh sách' }).click();
    const dialog = page.getByRole('dialog', { name: 'Thay đổi chưa lưu' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Tiếp tục sửa', exact: true }).click();
    await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('Bản nháp mới');
    await page.getByRole('button', { name: 'Quay lại danh sách' }).click();
    await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page.locator('form.form-panel')).toHaveCount(0);
    await page.locator('.note-open').filter({ hasText: 'Họp nhóm' }).click();
    await page.getByLabel('Nội dung', { exact: true }).fill('Bỏ bản này');
    await page.getByRole('button', { name: 'Quay lại danh sách' }).click();
    await dialog.getByRole('button', { name: 'Bỏ thay đổi' }).click();
    await page.locator('.note-open').filter({ hasText: 'Họp nhóm' }).click();
    await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('Bản nháp mới');
    await page.getByRole('button', { name: 'Quay lại danh sách' }).click();
    const row = page.locator('.note-row').filter({ hasText: 'Họp nhóm' });
    await row.locator('summary').click();
    await row.getByRole('button', { name: 'Xóa', exact: true }).click();
    await page.getByRole('dialog', { name: 'Xóa 1 ghi chú?' }).getByRole('button', { name: 'Xóa ghi chú', exact: true }).click();
    await expect(page.locator('.note-row')).toHaveCount(1);
    await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
    await expect(page.locator('.note-row')).toHaveCount(2);
    await page.getByRole('button', { name: 'Việc có lịch', exact: true }).click();
    await expect(page.getByLabel('Tuần đang xem')).toHaveText(range ?? '');
    await expect(page.getByLabel('Ngày đang chọn', { exact: true })).toHaveValue(date);
  });
test('Note tự lưu khi đổi ghi chú; rời trang và lỗi IndexedDB giữ nháp rồi thử lại', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Note', exact: true }).click();
  await note(page, 'Ghi chú A', 'Nội dung A');
  await note(page, 'Ghi chú B', 'Nội dung B');
  await page.locator('.note-open').filter({ hasText: 'Ghi chú A' }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('A chưa lưu');
  await page.locator('.note-open').filter({ hasText: 'Ghi chú B' }).click();
  const dialog = page.getByRole('dialog', { name: 'Thay đổi chưa lưu' });
  await expect(dialog).not.toBeVisible();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Ghi chú B');
  await expect(page.locator('.notes-sidebar')).toContainText('A chưa lưu');
  await page.getByLabel('Nội dung', { exact: true }).fill('B cần lưu');
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    let failed = false;
    IDBObjectStore.prototype.put = function (
      value: unknown,
      key?: IDBValidKey,
    ): IDBRequest<IDBValidKey> {
      if (!failed) {
        failed = true;
        IDBObjectStore.prototype.put = original;
        throw new DOMException(
          'Hết dung lượng. Giải phóng dung lượng rồi thử lại.',
          'QuotaExceededError',
        );
      }
      return original.call(this, value, key);
    };
  });
  await page.getByRole('button', { name: 'Việc có lịch', exact: true }).click();
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Lỗi:');
  await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('B cần lưu');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole('button', { name: 'Note', exact: true }).click();
  await page.locator('.note-open').filter({ hasText: 'Ghi chú B' }).click();
  await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('B cần lưu');
});
