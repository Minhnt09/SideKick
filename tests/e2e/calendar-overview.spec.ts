import { expect, test } from '@playwright/test';
test.use({ timezoneId: 'Asia/Ho_Chi_Minh' });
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
    await expect(page.locator('.planner-dialog .form-percent')).toHaveCount(0);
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

test('Phím / mở lại cột, sắp xếp việc chờ và giữ thứ tự sau tải lại', async ({ page }) => {
  await page.getByLabel('Ẩn cột trái').click();
  await page.keyboard.press('/');
  const input = page.locator('#quick-command');
  await expect(input).toBeFocused();
  await page.keyboard.press('/');
  await expect(input).toHaveValue('/');
  for (const title of ['Gửi báo giá', 'Kiểm tra lịch']) {
    await input.fill('Thêm việc ' + title);
    await input.press('Enter');
    await expect(input).toHaveValue('');
  }
  const jobs = page.locator('.side-job span');
  await expect(jobs).toHaveCount(2);
  const titles = await jobs.allTextContents();
  const first = (await jobs.first().boundingBox())!;
  const last = (await jobs.last().boundingBox())!;
  await page.mouse.move(first.x + 8, first.y + 6);
  await page.mouse.down();
  await page.mouse.move(last.x + 8, last.y + last.height, { steps: 6 });
  await page.mouse.up();
  await expect(jobs).toHaveText([titles[1], titles[0]]);
  await page.reload();
  await expect(jobs).toHaveText([titles[1], titles[0]]);
  await page.locator('.side-job').first().press('Alt+ArrowDown');
  await expect(jobs).toHaveText(titles);
  await expect(page.locator('.calendar-task')).toHaveCount(0);
});

test('Thẻ xem nhanh, dấu ngày có việc và chặn đánh dấu xong kế hoạch', async ({ page }) => {
  await page.getByRole('button', { name: '+ Thêm việc' }).click();
  await page.locator('[name=title]').fill('Xem bản thiết kế');
  await page.locator('[name=body]').fill('Kiểm tra màu');
  await page.locator('[name=start]').fill('09:00');
  await page.locator('[name=end]').fill('10:00');
  await page.locator('form.record-editor button[type=submit]').click();
  await expect(page.locator('.mini-days .has-work')).toHaveCount(1);
  await expect(page.locator('.week-ring')).toHaveCount(0);
  await page.locator('.task-open').hover();
  const preview = page.locator('.task-peek');
  for (const text of ['Xem bản thiết kế', '09:00–10:00', 'Kiểm tra màu'])
    await expect(preview).toContainText(text);
  await page.keyboard.press('Escape');
  await expect(preview).toHaveCount(0);
  await expect(page.locator('.task-check, .calendar-task.completed')).toHaveCount(0);
  await expect(page.locator('app-calendar').getByRole('progressbar')).toHaveCount(0);
  const quick = page.locator('#quick-command');
  await quick.fill('Đánh dấu xong Xem bản thiết kế');
  await quick.press('Enter');
  await expect(page.getByText(/Lịch chỉ dùng để ghi kế hoạch/)).toBeVisible();
  await expect(page.locator('.task-open strong')).toHaveText('Xem bản thiết kế');
});

test('Lịch di động mở gần giờ hiện tại, vuốt đổi ngày và giữ hàng thứ', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.reload();
  await expect(page.locator('.clock-label')).toBeInViewport();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await expect(page.locator('.calendar-days')).toBeInViewport();
  await expect(page.locator('.mobile-add')).toBeInViewport();
  const grid = page.locator('.calendar-scroll');
  await grid.evaluate((el) => {
    for (const [name, x] of [
      ['touchstart', 250],
      ['touchend', 90],
    ] as const) {
      const e = new Event(name, { bubbles: true, cancelable: true });
      Object.assign(e, {
        touches: [{ clientX: x, clientY: 300 }],
        changedTouches: [{ clientX: x, clientY: 305 }],
      });
      el.dispatchEvent(e);
    }
  });
  await expect(page.locator('.day-heading.selected time')).toHaveAttribute(
    'datetime',
    '2026-12-26',
  );
  await expect(page.locator('.planner-dialog')).toHaveCount(0);
});
