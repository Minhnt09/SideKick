import { expect, test } from '@playwright/test';

test('bảng chi tiêu dưới lịch, cột nhập bên phải và lưu dữ liệu', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/chi-tieu');
  const calendar = page.locator('.calendar-pane');
  const quick = page.locator('.quick-pane');
  const writing = page.locator('.writing-pane');
  const expenses = page.locator('.expense-entry-pane');
  const report = page.locator('.expense-report');
  await expect(quick.getByRole('textbox', { name: 'Nhập nhanh', exact: true })).toBeVisible();
  const boxes = await Promise.all([calendar, quick, writing, expenses, report].map(node => node.boundingBox()));
  const [c, q, w, e, r] = boxes.map(box => box!);
  expect(q.x).toBeGreaterThan(c.x + c.width);
  expect(w.x).toBe(q.x);
  expect(w.y).toBeGreaterThan(q.y + q.height);
  expect(e.x).toBe(q.x);
  expect(e.y).toBe(r.y);
  expect(r.x).toBe(c.x);
  expect(r.y).toBeGreaterThan(c.y + c.height);
  expect(r.width).toBe(c.width);
  expect(r.width).toBeGreaterThan(e.width);
  await expect(report.getByRole('region', { name: 'Chi tiêu trong tuần' })).toBeVisible();
  await expect(report.getByRole('region', { name: 'Tổng chi theo nhóm' })).toBeVisible();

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
  await expenses.getByRole('button', { name: '+ Thêm khoản chi' }).click();
  await expenses.getByLabel('Nội dung', { exact: true }).fill('Ăn trưa');
  await expenses.getByLabel('Số tiền VND').fill('40000');
  await expenses.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await expect(report).toContainText('Ăn trưa');
  await page.reload();
  await expect(report).toContainText('Ăn trưa');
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
  await page.getByRole('button', { name: '+ Thêm khoản chi', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Thay đổi chưa lưu' })).toBeVisible();
  await page.getByRole('button', { name: 'Tiếp tục sửa' }).click();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp');
});

for (const width of [1024, 1440]) {
  test(`bảng tuần đọc được và không tràn trang ở ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    const report = page.locator('.expense-report');
    await expect(report.locator('.expense-day')).toHaveCount(7);
    const days = await report.locator('.expense-day').evaluateAll(nodes => nodes.map(node => ({
      width: node.getBoundingClientRect().width,
      dateFits: node.querySelector('h3')!.scrollWidth <= node.querySelector('h3')!.clientWidth,
    })));
    expect(days.every(day => day.width >= 79 && day.dateFits)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
