import { test, expect } from '@playwright/test';
for (const width of [320, 390, 1024, 1440]) {
  test('Bảng công việc ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Công việc', exact: true }).click();
    const board = page.locator('app-task-board');
    await expect(board.locator('.tabs button span')).toHaveText(['Tất cả', 'Đã xong']);
    await expect(board.locator('.dates, .star')).toHaveCount(0);
    const add = board.getByLabel('Tên việc mới');
    await add.fill('Xử lý lỗi cân bằng tải LB');
    await add.press('Enter');
    const row = board.locator('tbody tr').first();
    await expect(row).toBeVisible();
    if (width < 1024) {
      await expect(row.locator('.memo')).toBeHidden();
      expect((await row.boundingBox())!.height).toBeLessThan(205);
      await row.getByLabel('Tùy chọn công việc').click();
      await expect(row.getByLabel('Xếp lịch')).toBeVisible();
      await board.getByLabel('Tìm kiếm, lọc và sắp xếp').click();
    }
    for (const [field, value] of [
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
    await expect(row).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.reload();
    await expect(row.locator('.due input')).toHaveValue('2027-02-15');
    await expect(row.locator('.memo textarea')).toHaveValue('Đối chiếu log');
    await expect(row.locator('.stage select')).toHaveValue('1');
    await expect(board.locator('.job, [aria-label="Lọc Phân loại"]')).toHaveCount(0);
    if (width < 1024) await board.getByLabel('Tìm kiếm, lọc và sắp xếp').click();
    await board.getByLabel('Lọc Ưu tiên').selectOption('1');
    await expect(row).toHaveCount(0);
    await board.getByLabel('Lọc Ưu tiên').selectOption('0');
    await row.getByLabel('Tích xong').click();
    await board.getByText('Đã xong', { exact: true }).click();
    await row.getByLabel('Bỏ tích').click();
    await board.getByText('Tất cả', { exact: true }).click();
    await expect(row).toBeVisible();
    await board.screenshot({ path: 'tmp/table-' + width + '.png' });
  });
}

test('Ưu tiên từ biểu mẫu, sửa ô, sắp xếp, tìm kiếm và hoàn tác', async ({ page }) => {
  await page.goto('/chua-xep-lich');
  const board = page.locator('app-task-board');
  await board.getByText('+ Thêm việc', { exact: true }).click();
  const form = page.locator('.record-editor');
  await form.getByLabel('Tên', { exact: true }).fill('A thứ nhất');
  await expect(form.getByLabel('Phân loại')).toHaveCount(0);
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
  await expect(first.locator('.priority select')).toHaveValue('0');
  await expect(first.locator('.star')).toHaveCount(0);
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
    if (width < 1024) await board.getByLabel('Tùy chọn công việc').click();
    await field.fill('65');
    await field.press('Enter');
    await expect(board.locator('.meter i')).toHaveAttribute('style', /65%/);
    await page.reload();
    await expect(field).toHaveValue('65');
    await board.screenshot({ path: 'tmp/progress-' + width + '.png' });
    if (width < 1024) await board.getByLabel('Tùy chọn công việc').click();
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

test('Bấm và kéo tiến độ, chỉ lưu khi thả', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.goto('/chua-xep-lich');
  const name = page.getByLabel('Tên việc mới');
  await name.fill('Thử tiến độ');
  await name.press('Enter');
  const meter = page.locator('.meter'),
    field = page.locator('.pct input');
  await expect(meter).toBeVisible();
  const rect = (await meter.boundingBox())!,
    y = rect.y + 22;
  await page.mouse.click(rect.x + rect.width / 2, y);
  await expect(field).toHaveValue(/^(49|50|51)$/);
  await expect(page.locator('.stage select')).toHaveValue('1');
  await page.mouse.move(rect.x + rect.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width + 20, y, { steps: 6 });
  await expect(field).toHaveValue('100');
  await expect(meter).toHaveAttribute('title', /^(49|50|51)%$/);
  await page.mouse.move(rect.x + rect.width * 0.75, y, { steps: 6 });
  await page.mouse.up();
  await expect(field).toHaveValue(/^7[3-7]$/);
  await expect(meter).toHaveAttribute('title', /^7[3-7]%$/);
  await page.reload();
  await expect(field).toHaveValue(/^7[3-7]$/);
  await page.mouse.move(rect.x + rect.width * 0.75, y);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width + 12, y);
  await page.mouse.up();
  await expect(field).toHaveCount(0);
  await page.getByText('Đã xong', { exact: true }).click();
  await expect(page.locator('.pct b')).toHaveText('100%');
});
test.describe('Kéo cảm ứng', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 700 } });
  test('Cuộn dọc giữ nguyên tiến độ và kéo ngang để sửa', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'CDP touch input');
    await page.goto('/chua-xep-lich');
    const name = page.getByLabel('Tên việc mới');
    await name.fill('Thử chạm');
    await name.press('Enter');
    await page.getByLabel('Tùy chọn công việc').click();
    const meter = page.locator('.meter'),
      field = page.locator('.pct input');
    await meter.scrollIntoViewIfNeeded();
    const client = await page.context().newCDPSession(page);
    const swipe = async (dx: number, dy: number) => {
      const r = (await meter.boundingBox())!;
      for (let i = 0; i <= 8; i++)
        await client.send('Input.dispatchTouchEvent', {
          type: i ? 'touchMove' : 'touchStart',
          touchPoints: [{ x: r.x + r.width * 0.25 + (dx * i) / 8, y: r.y + 22 + (dy * i) / 8 }],
        });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await swipe(0, -110);
    await expect(field).toHaveValue('0');
    await meter.scrollIntoViewIfNeeded();
    await swipe((await meter.boundingBox())!.width * 0.5, 0);
    await expect(field).toHaveValue(/^7[4-6]$/);
    await expect(page.locator('.stage select')).toHaveValue('1');
    await page.reload();
    await expect(field).toHaveValue(/^7[4-6]$/);
  });
});

test('Chạm tên để sửa trong bảng dưới, giữ ghi chú và hạn trên danh sách', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 24, 12));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/chua-xep-lich');
  const name = page.getByLabel('Tên việc mới');
  await name.fill('Chuyển server website');
  await name.press('Enter');
  const row = page.locator('app-task-board tbody tr');
  await row.locator('.mobileTitle').click();
  const editor = page.locator('.record-editor');
  await expect(editor).toBeVisible();
  const box = (await editor.boundingBox())!;
  expect(Math.abs(box.y + box.height - 844)).toBeLessThan(2);
  await editor.locator('.task-options input[type=date]').fill('2027-01-01');
  await editor.locator('textarea').fill('Kiểm tra DNS');
  await editor.locator('[type=submit]').click();
  await expect(row.locator('.summary')).toContainText('Hạn 01/01');
  await expect(row.getByLabel('Có ghi chú')).toBeVisible();
  await expect(row.locator('.memo')).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(row.locator('.mobileTitle')).toBeHidden();
  await expect(row.locator('.memo textarea')).toBeVisible();
  await expect(row.locator('.memo textarea')).toHaveValue('Kiểm tra DNS');
});

test('Ghi chú tự giãn theo nội dung khi nhập, tải lại và xóa bớt', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/chua-xep-lich');
  const add = page.getByLabel('Tên việc mới');
  await add.fill('Kiểm tra ghi chú');
  await add.press('Enter');
  const memo = page.locator('app-task-board .memo textarea');
  await expect(memo).toBeVisible();
  const height = () => memo.evaluate((el) => el.clientHeight);
  const initial = await height();
  const long = 'Kiểm tra giao diện trên điện thoại. '.repeat(5) + '\n' + 'x'.repeat(90);
  await memo.fill(long);
  expect(await height()).toBeGreaterThan(initial * 3);
  await memo.blur();
  await expect(memo).toHaveAttribute('title', long);
  await page.reload();
  await expect(memo).toHaveValue(long);
  expect(await memo.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  await memo.fill('Xong');
  expect(await height()).toBe(initial);
});

test('Việc mới đứng cuối theo thời điểm tạo, kể cả khi sửa tên và tải lại', async ({ page }) => {
  await page.goto('/chua-xep-lich');
  const board = page.locator('app-task-board');
  const add = board.getByLabel('Tên việc mới');
  const names = ['Xử lý email', 'Báo cáo', 'Gọi khách hàng'];
  for (const name of names) {
    await add.fill(name);
    await add.press('Enter');
    await expect(add).toHaveValue('');
  }
  const titles = board.locator('tbody .title textarea');
  const values = () => titles.evaluateAll((rows: HTMLTextAreaElement[]) => rows.map(row => row.value));
  await expect.poll(values).toEqual(names);
  await titles.first().fill('Xác nhận lịch');
  await titles.first().blur();
  await expect(titles.first()).toHaveAttribute('title', 'Xác nhận lịch');
  const expected = ['Xác nhận lịch', 'Báo cáo', 'Gọi khách hàng'];
  await page.reload();
  await expect.poll(values).toEqual(expected);
  const byName = board.getByRole('columnheader', { name: /Công việc/ }).getByRole('button');
  await byName.click();
  await expect.poll(values).toEqual(['Báo cáo', 'Gọi khách hàng', 'Xác nhận lịch']);
  await byName.click();
  await byName.click();
  await expect.poll(values).toEqual(expected);
  await board.getByRole('button', { name: 'Kanban' }).click();
  await expect(board.locator('.card-title')).toHaveText(expected);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(board.locator('.mobileTitle')).toHaveText(expected);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test('Phân biệt ba mức ưu tiên và phần trăm tiến độ · ' + colorScheme, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/chua-xep-lich');
    const add = page.getByLabel('Tên việc mới');
    await add.fill('Đọc báo cáo');
    await add.press('Enter');
    const priority = page.locator('.priority select');
    const colors = new Set<string>();
    for (const value of ['1', '0', '2']) {
      await priority.selectOption(value);
      await expect(priority).toHaveAttribute('data-option', value);
      colors.add(await priority.evaluate((el) => getComputedStyle(el).color));
    }
    expect(colors.size).toBe(3);
    const ink = await page.locator('.pct input').evaluate((el) => getComputedStyle(el).color);
    await expect(page.locator('.pct label')).toHaveCSS('color', ink);
    expect(ink).not.toBe(await page.locator('app-task-board').evaluate((el) => getComputedStyle(el).color));
  });
}
