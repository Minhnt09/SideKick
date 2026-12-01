import { expect, test } from '@playwright/test';

test('bốn ô, xem trước giờ và lưu việc cùng khoản chi', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/chi-tieu');
  const calendar = page.locator('.calendar-pane');
  const quick = page.locator('.quick-pane');
  const writing = page.locator('.writing-pane');
  const expenses = page.locator('.planner-sidebar');
  await expect(quick.getByRole('textbox', { name: 'Nhập nhanh', exact: true })).toBeVisible();
  const boxes = await Promise.all([calendar, quick, writing, expenses].map(node => node.boundingBox()));
  const [c, q, w, e] = boxes.map(box => box!);
  expect(q.x).toBeGreaterThan(c.x + c.width);
  expect(w.y).toBeGreaterThan(c.y + c.height);
  expect(e.x).toBe(q.x);
  expect(e.y).toBe(w.y);
  expect(w.width).toBeGreaterThan(e.width);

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
  await writing.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.locator('.calendar-task')).toContainText('Việc từ lịch');
  await page.locator('.calendar-task .task-open').click();
  await expect(quick.getByRole('dialog', { name: 'Chi tiết việc' })).toContainText('Chi tiết cần nhớ');
  await expenses.getByRole('button', { name: '+ Thêm khoản chi' }).click();
  await expenses.getByLabel('Nội dung', { exact: true }).fill('Ăn trưa');
  await expenses.getByLabel('Số tiền VND').fill('40000');
  await expenses.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(expenses).toContainText('Ăn trưa');
  await page.reload();
  await expect(expenses).toContainText('Ăn trưa');
  await expect(page.locator('.calendar-task')).toContainText('Việc từ lịch');
});

test('giữ bản nháp khi chuyển màn hình rộng sang điện thoại', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Bản nháp');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(page.locator('.writing-pane').getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp');
  await page.getByRole('button', { name: '+ Thêm khoản chi', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Thay đổi chưa lưu' })).toBeVisible();
  await page.getByRole('button', { name: 'Tiếp tục sửa' }).click();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp');
});
