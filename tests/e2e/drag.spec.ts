import { editorSubmit } from '../editor-selectors';
import { expect, test, type Page } from '@playwright/test';
async function create(page: Page, title = 'Kéo việc', start = '07:00', end = '09:00') {
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill(title);
  await page.getByLabel('Giờ bắt đầu').fill(start);
  await page.getByLabel('Giờ kết thúc').fill(end);
  await page.locator(editorSubmit).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
}
async function drag(page: Page, selector: string, dx: number, dy: number, drop = true) {
  await page.locator(selector).scrollIntoViewIfNeeded();
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error('Không có khối để kéo');
  const x = box.x + box.width / 2,
    y = box.y + Math.min(12, box.height / 2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
  if (drop) await page.mouse.up();
  return { x: x + dx, y: y + dy };
}
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-23T12:00:00+07:00'));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  if (page.viewportSize()!.width >= 1024) await page.getByLabel('Mật độ lịch').selectOption('standard');
});
test('chuột đổi giờ bước 15 và ngày; chỉ thả mới ghi, có Hoàn tác', async ({ page, context }) => {
  await create(page);
  const second = await context.newPage();
  await second.clock.setFixedTime(new Date('2026-11-23T12:00:00+07:00'));
  await second.goto('/');
  await drag(page, '.task-open', 0, 12, false);
  await expect(page.locator('.drag-preview')).toContainText('07:15');
  await expect(second.locator('.task-time')).toHaveText('07:00–09:00');
  await page.mouse.up();
  await expect(second.locator('.task-time')).toHaveText('07:15–09:15');
  await expect(page.getByRole('button', { name: 'Hoàn tác', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.task-time')).toHaveText('07:00–09:00');
  const lane = await page.locator('.calendar-lane').first().boundingBox();
  if (!lane) throw new Error('Không có cột ngày');
  await drag(page, '.task-open', lane.width, 24);
  await expect(page.locator('.calendar-lane[data-date="2026-11-24"] .task-time')).toHaveText(
    '07:30–09:30',
  );
  await expect(page.getByRole('status')).toContainText('Đã đổi lịch');
});
test('kéo mép dưới đổi độ dài, thả ngoài và Escape trả về dữ liệu cũ', async ({ page }) => {
  await create(page);
  const handle = page.locator('.resize-handle');
  await handle.scrollIntoViewIfNeeded();
  await drag(page, '.resize-handle', 0, 12);
  await expect(page.locator('.task-time')).toHaveText('07:00–09:15');
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await drag(page, '.task-open', 0, 24, false);
  await page.mouse.move(2, 2);
  await page.mouse.up();
  await expect(page.locator('.task-time')).toHaveText('07:00–09:00');
  await expect(page.locator('.drag-preview')).toHaveCount(0);
  await drag(page, '.task-open', 0, 24, false);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('.task-time')).toHaveText('07:00–09:00');
  await expect(page.getByRole('dialog', { name: 'Sửa việc' })).toHaveCount(0);
});
test('lịch ngày kéo chỉ đổi giờ, bàn phím dùng form đổi ngày và độ dài', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await create(page);
  await drag(page, '.move-handle', 20, 12);
  await expect(page.locator('.task-time')).toHaveText('07:15–09:15');
  const handle = page.locator('.move-handle');
  await handle.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Kéo việc');
  await page.getByLabel('Ngày', { exact: true }).fill('24/11/2026');
  await page.getByLabel('Giờ kết thúc').fill('10:00');
  await page.locator(editorSubmit).click();
  await expect(page.locator('.planner-dialog')).toHaveCount(0);
  await page.getByLabel('Ngày đang chọn', { exact: true }).fill('24/11/2026');
  await expect(page.locator('.task-time')).toHaveText('07:15–10:00');
});
test('kéo bám biên 06:00 và 24:00, không vượt khung giờ', async ({ page }) => {
  await create(page, 'Biên ngày', '07:00', '08:00');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('.calendar-scroll').evaluate(async (el) => {
    el.scrollIntoView({ block: 'start' });
    // Wait for document scrolling before hit-testing.
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
  await drag(page, '.task-open', 0, -48);
  await expect(page.locator('.task-time')).toHaveText('06:00–07:00');
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await page.locator('.task-open').click();
  await expect(page.getByRole('dialog', { name: 'Sửa việc' })).toBeVisible();
  await page.getByLabel('Giờ bắt đầu').fill('23:00');
  await page.getByLabel('Giờ kết thúc').fill('23:30');
  await page.locator(editorSubmit).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await expect(page.locator('.task-time')).toHaveText('23:00–23:30');
  await expect(page.locator('.notice')).toHaveCount(0, { timeout: 8000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('.calendar-scroll').evaluate(async (el) => {
    window.scrollTo(0, el.getBoundingClientRect().bottom + window.scrollY - window.innerHeight + 120);
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
  await drag(page, '.task-open', 0, 24, false);
  await expect(page.locator('.drag-preview')).toContainText('23:30–24:00');
  await page.mouse.up();
  await expect(page.locator('.task-time')).toHaveText('23:30–24:00');
});
test('lịch tháng cập nhật sau khi thêm khoản chi và Hoàn tác', async ({ page }) => {
  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  await page.getByRole('button', { name: '+ Thêm khoản chi', exact: true }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Ăn trưa');
  await page.getByLabel('Số tiền VND').fill('50000');
  await page.locator(editorSubmit).click();
  const day = page.locator('[data-month-date="2026-11-23"]');
  await expect(day).toHaveClass(/has-spending/);
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(day).not.toHaveClass(/has-spending/);
});

test('giữ chuột sát mép trên cuộn tới 06:00 rồi dừng mà vẫn thả được', async ({ page }) => {
  await create(page, 'Giữ ở đầu lịch', '07:00', '08:00');
  const grid = page.locator('.calendar-scroll');
  await grid.evaluate((el) => {
    el.scrollIntoView({ block: 'start' });
    window.scrollBy(0, 17);
  });
  expect(await grid.evaluate((el) => el.getBoundingClientRect().top)).toBeLessThan(-15);
  const { y } = await drag(page, '.task-open', 0, -31, false);
  expect(y).toBeGreaterThan(0);
  expect(y).toBeLessThan(24);
  // Hold through multiple auto-scroll frames, including the last partial step.
  const positions = await grid.evaluate(async (el) => {
    const samples: number[] = [];
    for (let i = 0; i < 8; i++) {
      await new Promise(requestAnimationFrame);
      samples.push(el.getBoundingClientRect().top);
    }
    return samples;
  });
  expect(positions.slice(-3)).toEqual([0, 0, 0]);
  await expect(page.locator('.drag-preview')).toContainText('06:00–07:00');
  await expect(page.locator('.drag-preview')).not.toHaveClass(/invalid-drop/);
  await page.mouse.up();
  await expect(page.locator('.task-time')).toHaveText('06:00–07:00');
});

test('Rê nhẹ khi bấm vẫn mở việc, không đổi giờ', async ({ page }) => {
  await create(page);
  await drag(page, '.task-open', 1, 6);
  await expect(page.getByRole('dialog', { name: 'Sửa việc' })).toBeVisible();
  await expect(page.getByLabel('Giờ bắt đầu')).toHaveValue('07:00');
  await expect(page.getByLabel('Giờ kết thúc')).toHaveValue('09:00');
});

test('Chỉ kéo tay cầm mới đổi thời lượng, bấm hụt không mở form', async ({ page }) => {
  await create(page);
  await page.locator('.move-handle').click();
  await drag(page, '.resize-handle', 12, 2);
  await expect(page.locator('.planner-dialog')).toHaveCount(0);
  const box = (await page.locator('.task-open').boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height - 3;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 12, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('.task-time')).toHaveText('07:15–09:15');
  await expect(page.locator('.planner-dialog')).toHaveCount(0);
});
