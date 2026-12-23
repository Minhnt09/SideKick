import { editorSubmit } from '../editor-selectors';
import { expect, test, type Page } from '@playwright/test';

async function createTask(page: Page, title: string, start: string, end: string, done = false) {
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill(title);
  await page.getByLabel('Giờ bắt đầu', { exact: true }).fill(start);
  await page.getByLabel('Giờ kết thúc', { exact: true }).fill(end);
  await page.locator(editorSubmit).click();
  if (done)
    await page
      .locator('.record')
      .filter({ hasText: title })
      .getByRole('button', { name: 'Tích xong', exact: true })
      .click();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-29T12:00:00+07:00'));
  await page.goto('/');
});

test('quy tắc chọn ngày, đổi tuần, Hôm nay và giữ tuần khi mở Note', async ({ page }) => {
  await expect(page.getByLabel('Ngày đang chọn', { exact: true })).toHaveValue('29/11/2026');
  await expect(page.locator('.week-range')).toHaveText('23/11–29/11/2026');
  await page.getByRole('button', { name: 'Tuần trước', exact: true }).click();
  await expect(page.getByLabel('Ngày đang chọn', { exact: true })).toHaveValue('16/11/2026');
  await page.getByRole('button', { name: 'Chọn ngày 18/11/2026' }).click();
  await expect(page.getByLabel('Ngày đang chọn', { exact: true })).toHaveValue('18/11/2026');
  await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await page.getByRole('button', { name: 'Việc có lịch', exact: true }).click();
  await expect(page.locator('.week-range')).toHaveText('16/11–22/11/2026');
  await expect(page.getByLabel('Ngày đang chọn', { exact: true })).toHaveValue('18/11/2026');
  await page.getByRole('button', { name: 'Tuần sau', exact: true }).click();
  await expect(page.getByLabel('Ngày đang chọn', { exact: true })).toHaveValue('29/11/2026');
  await page.getByRole('button', { name: 'Hôm nay', exact: true }).click();
  await expect(page.getByLabel('Ngày đang chọn', { exact: true })).toHaveValue('29/11/2026');
});

test('lưới 06:00–24:00, 48px mỗi giờ và bắt đầu ở 06:00', async ({ page }) => {
  await expect(page.locator('.calendar-scroll')).toHaveJSProperty('scrollTop', 0);
  await expect(page.locator('.calendar-hour')).toHaveCount(19);
  await expect(page.locator('.calendar-hour').first()).toHaveText('06:00');
  await expect(page.locator('.calendar-hour').last()).toHaveText('24:00');
  const gap = await page
    .locator('.calendar-hour')
    .evaluateAll(
      (rows) => rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top,
    );
  expect(gap).toBe(48);
  await expect(page.locator('.calendar-lane').first()).toHaveCSS('height', '864px');
});

test('khối ngắn 20px, ô tích từ 44px, đã xong và mở sửa bằng bàn phím', async ({ page }) => {
  await createTask(page, 'Việc một phút', '06:00', '06:01');
  await createTask(page, 'Việc 54 phút', '07:00', '07:54');
  await createTask(page, 'Việc 55 phút', '08:00', '08:55');
  await createTask(page, 'Việc đã xong', '09:00', '10:00', true);
  const tiny = page.locator('.calendar-task').filter({ hasText: 'Việc một phút' });
  await expect(tiny).toHaveCSS('height', '20px');
  await expect(tiny.locator('.task-check')).toHaveCount(0);
  await expect(
    page.locator('.calendar-task').filter({ hasText: 'Việc 54 phút' }).locator('.task-check'),
  ).toHaveCount(0);
  await expect(
    page.locator('.calendar-task').filter({ hasText: 'Việc 55 phút' }).locator('.task-check'),
  ).toHaveCount(1);
  const completed = page.locator('.calendar-task').filter({ hasText: 'Việc đã xong' });
  await expect(completed).toHaveClass(/completed/);
  await expect(completed.locator('strong')).toHaveCSS('text-decoration-line', 'line-through');
  await expect(completed).toContainText('✓');
  const opener = tiny.getByRole('button', { name: 'Việc một phút 06:00–06:01', exact: true });
  await page.keyboard.press('Tab');
  await opener.focus();
  await expect(opener).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await page
    .getByRole('dialog', { name: 'Chi tiết việc' })
    .getByRole('button', { name: 'Sửa', exact: true })
    .click();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Việc một phút');
});

test('giữ tuần, ngày và toàn bộ bản nháp khi vượt 1024 theo cả hai hướng', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.getByRole('button', { name: 'Tuần trước', exact: true }).click();
  await page.getByRole('button', { name: 'Chọn ngày 18/11/2026' }).click();
  await page.getByRole('button', { name: '+ Thêm việc' }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Bản nháp');
  await page.getByLabel('Mô tả', { exact: true }).fill('Nội dung chưa lưu');
  await page.getByLabel('Giờ bắt đầu').fill('23:30');
  await page.getByLabel('Giờ kết thúc').fill('24:00');
  await page.getByLabel('Màu', { exact: true }).selectOption('orange');
  for (const width of [1024, 768]) {
    await page.setViewportSize({ width, height: 1024 });
    await expect(page.locator('.calendar-lane:visible')).toHaveCount(width < 1024 ? 1 : 7);
    await expect(page.locator('.week-range')).toHaveText('16/11–22/11/2026');
    await expect(page.getByLabel('Ngày đang chọn', { exact: true })).toHaveValue('18/11/2026');
    await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp');
    await expect(page.getByLabel('Mô tả', { exact: true })).toHaveValue('Nội dung chưa lưu');
    await expect(page.getByLabel('Giờ bắt đầu')).toHaveValue('23:30');
    await expect(page.getByLabel('Giờ kết thúc')).toHaveValue('24:00');
    await expect(page.getByLabel('Màu', { exact: true })).toHaveValue('orange');
  }
});

test('khối cập nhật trực tiếp từ Dexie giữa hai trang cùng context', async ({ page, context }) => {
  const second = await context.newPage();
  await second.clock.setFixedTime(new Date('2026-11-29T12:00:00+07:00'));
  await second.goto('/');
  await createTask(page, 'Đồng bộ lịch', '06:30', '07:30');
  await expect(second.locator('.calendar-task').filter({ hasText: 'Đồng bộ lịch' })).toBeVisible();
});

test('khối ngắn giữ cả tên và giờ, ô tích hiển thị gọn vẫn có vùng chạm 44px', async ({ page }) => {
  await createTask(page, 'Việc ngắn', '06:00', '06:01');
  await createTask(page, 'Việc dài', '07:00', '08:00');
  const tiny = page.locator('.calendar-task').filter({ hasText: 'Việc ngắn' });
  await expect(tiny.locator('strong')).toBeVisible();
  await expect(tiny.locator('.task-time')).toBeVisible();
  const title = await tiny.locator('strong').boundingBox();
  expect(title?.height).toBeGreaterThan(0);
  const check = page
    .locator('.calendar-task')
    .filter({ hasText: 'Việc dài' })
    .locator('.task-check');
  await expect(check).toHaveCSS('width', '44px');
  await expect(check).toHaveCSS('height', '44px');
  await expect(check.locator('span')).toHaveCSS('width', '18px');
});

test('ô trống mở bản nháp chưa ghi dữ liệu và cuối ngày vẫn mở sửa được', async ({ page }) => {
  await page
    .locator('.calendar-lane:visible')
    .last()
    .click({ position: { x: 40, y: 310 } });
  await expect(page.locator('form.form-panel')).toHaveCount(1);
  await expect(page.locator('.calendar-task')).toHaveCount(0);
  await page.getByRole('button', { name: 'Bỏ thay đổi', exact: true }).click();
  await createTask(page, 'Phút cuối ngày', '23:59', '24:00');
  await page
    .locator('.calendar-scroll')
    .evaluate((element) => (element.scrollTop = element.scrollHeight));
  const task = page.locator('.calendar-task').filter({ hasText: 'Phút cuối ngày' });
  await expect(task).toHaveCSS('height', '20px');
  await task.getByRole('button', { name: 'Phút cuối ngày 23:59–24:00', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Chi tiết việc' })
    .getByRole('button', { name: 'Sửa', exact: true })
    .click();
  await expect(page.getByLabel('Giờ kết thúc')).toHaveValue('24:00');
});
