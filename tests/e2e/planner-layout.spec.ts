import { expect, test } from '@playwright/test';

test('ẩn bảng chi tiêu dưới lịch, cột nhập bên phải và lưu dữ liệu', async ({ page }) => {
  // The first lane is Monday. Keep the same day selected after reloading the expense page.
  await page.clock.setFixedTime(new Date('2026-12-21T10:00:00+07:00'));
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/');
  const calendar = page.locator('.calendar-pane');
  const quick = page.locator('.quick-pane');
  const writing = page.locator('.writing-pane');
  await expect(page.getByText('Chi tiêu trong ngày', { exact: true })).toHaveCount(0);
  const report = page.locator('app-expenses');
  await expect(quick.getByRole('textbox', { name: 'Nhập nhanh', exact: true })).toBeVisible();
  await expect(calendar.locator('.calendar-lane').first()).toBeVisible();
  await expect(report).toHaveCount(0);
  const boxes = await Promise.all([calendar, quick, writing].map(node => node.boundingBox()));
  const [c, q, w] = boxes.map(box => box!);
  expect(q.x).toBeGreaterThan(c.x + c.width);
  expect(w.x).toBe(q.x);
  expect(w.y).toBeGreaterThan(q.y + q.height);
  const lane = page.locator('.calendar-lane').first();
  const laneBox = (await lane.boundingBox())!;
  const scrollBox = (await page.locator('.calendar-scroll').boundingBox())!;
  await page.mouse.move(laneBox.x + laneBox.width / 2, scrollBox.y + 100);
  const marker = page.locator('.calendar-hover-time');
  await expect(marker).toBeVisible();
  const time = await marker.innerText();
  await page.mouse.click(laneBox.x + laneBox.width / 2, scrollBox.y + 100);
  await expect(writing.getByLabel('Giờ bắt đầu')).toHaveValue(time);
  await writing.getByLabel('Tên', { exact: true }).fill('Việc từ lịch');
  await writing.getByLabel('Mô tả').fill('Chi tiết cần nhớ');
  await writing.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await expect(page.locator('.calendar-task')).toContainText('Việc từ lịch');
  await page.getByRole('button', { name: 'Xem danh sách việc' }).click();
  await expect(writing.locator('.daily-tasks')).toBeVisible();
  await page.locator('.calendar-task .task-open').click();
  await expect(writing.getByRole('dialog', { name: 'Chi tiết việc' })).toContainText('Chi tiết cần nhớ');
  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  await page.getByRole('button', { name: '+ Thêm khoản chi', exact: true }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Ăn trưa');
  await page.getByLabel('Số tiền VND').fill('40000');
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await expect(report).toContainText('Ăn trưa');
  await page.reload();
  await expect(report).toContainText('Ăn trưa');
  await page.getByRole('button', { name: 'Việc có lịch', exact: true }).click();
  await expect(report).toHaveCount(0);
  await expect(page.locator('.calendar-task')).toContainText('Việc từ lịch');
});

test('giữ bản nháp khi chuyển màn hình rộng sang điện thoại', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.locator('.writing-pane').getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Bản nháp');
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('.writing-pane').getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(page.locator('.writing-pane').getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp');
  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Thay đổi chưa lưu' })).toBeVisible();
  await page.getByRole('button', { name: 'Tiếp tục sửa', exact: true }).click();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp');
});

for (const width of [1024, 1440]) {
  test(`lịch không kèm báo cáo và không tràn trang ở ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await expect(page.locator('.calendar-pane')).toBeVisible();
    await expect(page.locator('.planner-tools .planner-card')).toHaveCount(2);
    await expect(page.locator('app-expenses')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

for (const width of [390, 1440]) {
  test(`chọn đúng thứ trong tháng và chuyển đến tuần mới ở ${width}px`, async ({page}) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const field = page.getByLabel('Ngày đang chọn', {exact:true});
    await field.fill('29/02/2024');
    const picker = page.locator('#selected-date-editor');
    await picker.locator('button[aria-expanded]').click();
    const first = picker.getByRole('button', {name:'01/02/2024'});
    await expect(first).toHaveCSS('grid-column-start','4');
    await first.focus();
    await page.keyboard.press('Escape');
    await expect(picker.locator('button[aria-expanded]')).toBeFocused();
    await picker.locator('button[aria-expanded]').click();
    await picker.getByRole('button', {name:'Tháng sau'}).click();
    await picker.getByRole('button', {name:'03/03/2024'}).click();
    await expect(field).toHaveValue('03/03/2024');
    await expect(page.locator('.day-heading.selected time')).toHaveAttribute('datetime','2024-03-03');
    await expect(picker.locator('.date-picker')).toHaveCount(0);
  });
}
