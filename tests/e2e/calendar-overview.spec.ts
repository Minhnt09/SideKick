import { expect, test } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.clock.setFixedTime(new Date('2026-12-25T14:15:00+07:00'));
  await page.goto('/');
  await expect(page.locator('.calendar-side')).toBeVisible();
});
test('Lịch tháng điều hướng xuyên năm và ghi nhớ cột, mật độ', async ({ page }) => {
  const side = page.locator('.calendar-side');
  const calendar = page.locator('.calendar');
  const width = (await calendar.boundingBox())!.width;
  await expect(side).toHaveCSS('width', '272px');
  await expect(page.locator('.day-heading time:visible')).toHaveCount(0);
  await expect(page.locator('.day-heading .weekday:visible')).toHaveCount(7);
  await expect(side.locator('.this-week')).toHaveCount(7);
  await side.getByLabel('Xem tháng sau').click();
  await expect(side.locator('.month-head h2')).toHaveText('Tháng 1, 2027');
  await side.getByRole('button', { name: '4 tháng 1 năm 2027', exact: true }).click();
  await expect(page.locator('.week-range')).toHaveText('04/01–10/01/2027');
  await page.getByLabel('Ẩn cột trái').click();
  await expect(side).toBeHidden();
  await expect(page.locator('.day-heading time:visible')).toHaveCount(7);
  expect((await calendar.boundingBox())!.width).toBeGreaterThan(width + 260);
  const select = page.getByLabel('Mật độ lịch');
  await select.selectOption('large');
  await page.reload();
  await expect(select).toHaveValue('large');
  await expect(side).toBeHidden();
  await expect(page.locator('.day-heading time:visible')).toHaveCount(7);
  await page.getByLabel('Hiện cột trái').click();
  await expect(side.getByRole('textbox', { name: 'Nhập nhanh' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(side).toHaveCount(0);
  await expect(page.locator('.day-heading time:visible')).toHaveCount(7);
  await expect(page.locator('.daily-tasks, .planner-tools, .backup-link')).toHaveCount(0);
  await expect(page.locator('.calendar-lane:visible')).toHaveCount(1);
  await expect(page.locator('.hour-line:visible').first()).toHaveCSS('height', '48px');
});
test('Thu gọn vừa chiều cao, không tràn ngang hoặc che ô 24 giờ', async ({ page }) => {
  for (const [width, height] of [
    [1440, 960],
    [1280, 800],
    [1024, 768],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('.calendar-hour').last()).toBeInViewport({ ratio: 1 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBeTruthy();
    const month = page.locator('.mini-days');
    expect(await month.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
    await expect(page.locator('.calendar-lane').first()).toHaveCSS(
      'height',
      width >= 1440 ? '576px' : /[45]\d\dpx/,
    );
  }
});
for (const [mode, step] of [
  ['compact', 32],
  ['standard', 48],
  ['large', 64],
] as const) {
  test('Kéo việc chờ, dời giờ và hoàn tác ở mức ' + mode, async ({ page }) => {
    await page.getByLabel('Mật độ lịch').selectOption(mode);
    const lane = page.locator('.calendar-lane').nth(2);
    await expect(lane).toHaveCSS('height', step * 18 + 'px');
    const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
    await input.fill('Thêm việc Gửi báo giá');
    await input.press('Enter');
    const job = page.locator('.side-job');
    await expect(job).toHaveCount(1);
    await job.click();
    await expect(page.locator('.planner-dialog [name=title]')).toHaveValue('Gửi báo giá');
    await page.keyboard.press('Escape');
    await expect(page.locator('.planner-dialog')).toHaveCount(0);
    const start = (await job.boundingBox())!,
      box = (await lane.boundingBox())!;
    const x = box.x + box.width / 2,
      y = box.y + step * 3.5;
    await page.mouse.move(start.x + 35, start.y + 20);
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 8 });
    await expect(page.locator('.drag-preview')).toContainText('09:30–10:30');
    await page.mouse.up();
    await expect(job).toHaveCount(0);
    await expect(lane.locator('.task-time')).toHaveText('09:30–10:30');
    await page.mouse.move(x, y + 10);
    await page.mouse.down();
    await page.mouse.move(x, y + 10 + step / 2, { steps: 5 });
    await page.mouse.up();
    await expect(lane.locator('.task-time')).toHaveText('10:00–11:00');
    await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
    await expect(lane.locator('.task-time')).toHaveText('09:30–10:30');
    await page.reload();
    await expect(lane.locator('.task-time')).toHaveText('09:30–10:30');
    await expect(job).toHaveCount(0);
  });
}

test('Thả sát nửa đêm và hoàn tác về danh sách chờ', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await input.fill('Thêm việc Kiểm tra báo cáo');
  await input.press('Enter');
  const job = page.locator('.side-job');
  await expect(job).toHaveCount(1);
  const lane = page.locator('.calendar-lane').first();
  const start = (await job.boundingBox())!;
  const box = (await lane.boundingBox())!;
  await page.mouse.move(start.x + 35, start.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 8, { steps: 8 });
  await expect(page.locator('.drag-preview')).toContainText('23:45–24:00');
  await page.mouse.up();
  await expect(lane.locator('.task-time')).toHaveText('23:45–24:00');
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(job).toHaveText(/Kiểm tra báo cáo/);
  await expect(lane.locator('.task-time')).toHaveCount(0);
});
