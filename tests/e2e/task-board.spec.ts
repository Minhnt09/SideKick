import { test, expect } from '@playwright/test';
for (const width of [320, 390, 1024, 1440]) {
  test('Bảng công việc ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Công việc', exact: true }).click();
    const board = page.locator('app-task-board');
    const add = board.getByLabel('Tên việc mới');
    await add.fill('Xử lý lỗi cân bằng tải LB');
    await add.press('Enter');
    const row = board.locator('tbody tr').first();
    await expect(row).toBeVisible();
    for (const [field, value] of [
      ['job', '1'],
      ['priority', '0'],
      ['stage', '1'],
    ]) {
      await row.locator('.' + field + ' select').selectOption(value);
      await expect(row.locator('.' + field + ' select')).toHaveAttribute('data-option', value);
    }
    await row.locator('.memo textarea').fill('Đối chiếu log');
    await row.locator('.memo textarea').blur();
    await expect(row.locator('.memo textarea')).toHaveAttribute('title', 'Đối chiếu log');
    await row.locator('.due input').fill('2027-02-15');
    await row.locator('.due input').blur();
    await expect(row.locator('.star button')).toHaveAttribute('aria-pressed', 'true');
    await board.getByLabel('Ngày sau').click();
    await expect(row).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.reload();
    await expect(row.locator('.due input')).toHaveValue('2027-02-15');
    await expect(row.locator('.memo textarea')).toHaveValue('Đối chiếu log');
    await expect(row.locator('.stage select')).toHaveValue('1');
    await expect(row.locator('.job select')).toHaveValue('1');
    await board.getByLabel('Lọc Phân loại').selectOption('0');
    await expect(row).toHaveCount(0);
    await board.getByLabel('Lọc Phân loại').selectOption('1');
    await row.getByLabel('Tích xong').click();
    await board.getByText('Đã xong', { exact: true }).click();
    await row.getByLabel('Bỏ tích').click();
    await board.getByText('Tất cả', { exact: true }).click();
    await expect(row).toBeVisible();
    await board.screenshot({ path: 'tmp/table-' + width + '.png' });
  });
}

test('Phân loại từ biểu mẫu, sửa ô, sắp xếp, tìm kiếm và hoàn tác', async ({ page }) => {
  await page.goto('/chua-xep-lich');
  const board = page.locator('app-task-board');
  await board.getByText('+ Thêm việc', { exact: true }).click();
  const form = page.locator('.record-editor');
  await form.getByLabel('Tên', { exact: true }).fill('A thứ nhất');
  await form.getByLabel('Phân loại').selectOption('2');
  await form.getByLabel('Ưu tiên').selectOption('0');
  await form.getByLabel('Trạng thái').selectOption('1');
  await form.getByLabel('Hạn', { exact: true }).fill('2027-06-02');
  await form.locator('[type=submit]').click();
  await expect(form).toHaveCount(0);
  await expect(board.locator('tbody tr')).toHaveCount(1);
  const entry = board.getByLabel('Tên việc mới');
  await entry.fill('B thứ hai');
  await entry.press('Enter');
  const rows = board.locator('tbody tr');
  await expect(rows).toHaveCount(2);
  await board
    .getByRole('columnheader', { name: /Công việc/ })
    .getByRole('button')
    .click();
  const first = rows.first();
  await expect(first.locator('.job select')).toHaveValue('2');
  await expect(first.locator('.star button')).toHaveAttribute('aria-pressed', 'true');
  await expect(first.locator('.due span')).toHaveText('02/06/2027');
  const title = first.getByLabel('Tên công việc');
  await title.fill('A đã sửa');
  await title.press('Enter');
  await expect(rows.last().getByLabel('Tên công việc')).toBeFocused();
  await expect(title).toHaveAttribute('title', 'A đã sửa');
  await board.getByLabel('Tìm công việc').fill('đã sửa');
  await expect(rows).toHaveCount(1);
  await first.getByLabel('Xóa', { exact: true }).click();
  await expect(rows).toHaveCount(0);
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(title).toHaveValue('A đã sửa');
});
for (const width of [320, 1440]) {
  test('Tiến độ công việc ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ colorScheme: width === 320 ? 'dark' : 'light' });
    await page.goto('/chua-xep-lich');
    const board = page.locator('app-task-board');
    await board.locator('.gold').click();
    const form = page.locator('.record-editor');
    await form.getByLabel('Tên', { exact: true }).fill('Hoàn thiện website');
    await form.locator('.form-percent input').fill('35');
    await form.locator('[type=submit]').click();
    const field = board.locator('.pct input');
    await expect(field).toHaveValue('35');
    await expect(board.locator('.stage select')).toHaveValue('1');
    await field.fill('65');
    await field.press('Enter');
    await expect(board.locator('.meter i')).toHaveAttribute('style', /65%/);
    await page.reload();
    await expect(field).toHaveValue('65');
    await board.screenshot({ path: 'tmp/progress-' + width + '.png' });
    await field.fill('100');
    await field.press('Enter');
    await expect(field).toHaveCount(0);
    await board.getByText('Đã xong', { exact: true }).click();
    await expect(board.locator('.pct')).toContainText('100%');
    await board.getByLabel('Bỏ tích').click();
    await board.getByText('Tất cả', { exact: true }).click();
    await expect(field).toHaveValue('65');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  });
}
