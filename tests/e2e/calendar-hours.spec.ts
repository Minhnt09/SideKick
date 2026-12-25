import { editorSubmit } from '../editor-selectors';
import { expect, test, type Page } from '@playwright/test';

// These geometry regressions use the standard 48 px hour.
test.beforeEach(async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('sidekick:local:calendar',JSON.stringify({density:'standard'})));
});

async function create(page: Page, title: string, start: string, end: string, color?: string) {
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill(title);
  await page.getByLabel('Giờ bắt đầu').fill(start);
  await page.getByLabel('Giờ kết thúc').fill(end);
  if (color) await page.getByLabel('Màu', { exact: true }).selectOption(color);
  await page.locator(editorSubmit).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
}

for (const width of [390, 1440]) {
  test(`lịch bắt đầu 06:00, bấm và rê chuột đúng giờ ở ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1100 });
    await page.goto('/');
    const scroll = page.locator('.calendar-scroll');
    const lane = page.locator('.calendar-lane:visible').first();
    await expect(page.locator('.calendar-hour').first()).toHaveText('06:00');
    await expect(page.locator('.calendar-hour').last()).toHaveText('24:00');
    await expect(lane.locator('.hour-line')).toHaveCount(18);
    expect(await scroll.evaluate(node => node.scrollTop)).toBe(0);
    await scroll.scrollIntoViewIfNeeded();
    const box = (await lane.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 60);
    await expect(page.locator('.calendar-hover-time')).toHaveText('07:15');
    await page.mouse.move(box.x + box.width / 2, box.y + 61);
    await expect(page.locator('.calendar-hover-time')).toHaveText('07:15');
    await page.mouse.move(box.x + box.width / 2, box.y + 64);
    await expect(page.locator('.calendar-hover-time')).toHaveText('07:20');
    await page.mouse.click(box.x + box.width / 2, box.y + 64);
    await expect(page.getByLabel('Giờ bắt đầu')).toHaveValue('07:20');
  });
}

test('việc trước 06:00 vẫn tìm được, việc qua 06:00 được cắt đúng vị trí', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/');
  await create(page, 'Việc sớm', '04:00', '05:00');
  await create(page, 'Qua sáu giờ', '05:30', '06:30');
  await create(page, 'Bảy giờ', '07:00', '08:00');
  await expect(page.locator('.calendar-task').filter({ hasText: 'Việc sớm' })).toHaveCount(0);
  const crossing = page.locator('.calendar-task').filter({ hasText: 'Qua sáu giờ' });
  await expect(crossing).toHaveCSS('top', '0px');
  await expect(crossing).toHaveCSS('height', '24px');
  await expect(page.locator('.calendar-task').filter({ hasText: 'Bảy giờ' })).toHaveCSS('top', '48px');
  await page.locator('.find-trigger').click();
  await page.getByRole('searchbox').fill('Việc sớm');
  await expect(page.locator('.result').first()).toContainText('Việc sớm');
  await page.reload();
  await expect(page.locator('.calendar-task').filter({ hasText: 'Qua sáu giờ' })).toHaveCSS('top', '0px');
});

test('khối ba giờ giữ đúng chiều cao với tay nắm chuột nhỏ gọn', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/');
  await create(page, 'Đi học', '07:00', '10:00');
  const task = page.locator('.calendar-task').filter({ hasText: 'Đi học' });
  await expect(task).toHaveCSS('height', '144px');
  await expect(task.locator('.move-handle')).toHaveCSS('width', '28px');
  await expect(task.locator('.resize-handle')).toHaveCSS('height', '28px');
  const move = (await task.locator('.move-handle').boundingBox())!;
  const resize = (await task.locator('.resize-handle').boundingBox())!;
  expect(move.x + move.width).toBeLessThanOrEqual(resize.x);
  expect(move.y).toBe(resize.y);
});

for (const width of [390, 1440]) {
  test(`lịch hiển thị trọn giờ, cuộn bằng trang ở ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const grid = page.locator('.calendar-scroll');
    expect(await grid.evaluate(node => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1);
    expect((await grid.boundingBox())!.height).toBeGreaterThanOrEqual(864);
    await page.locator('.calendar-hour').last().scrollIntoViewIfNeeded();
    await expect(page.locator('.calendar-hour').last()).toBeInViewport();
    expect(await grid.evaluate(node => node.scrollTop)).toBe(0);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });
}

test.describe('Lịch giấy', () => {
  test.use({ timezoneId: 'Asia/Ho_Chi_Minh' });
  test('việc đang diễn ra có viền nổi bật và giữ sắc màu sau khi hoàn thành', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-15T10:00:00+07:00'));
    await page.goto('/');
    await create(page, 'Việc trước', '09:00', '10:00');
    await create(page, 'Đang họp', '10:00', '11:00');
    const active = page.locator('.calendar-task.in-progress');
    await expect(active).toHaveCount(1);
    await expect(active).toContainText('Đang họp');
    await expect(active).toHaveCSS('border-left-color', 'rgb(83, 113, 166)');
    await active.locator('.task-check').click();
    await expect(active).toHaveCount(0);
    await expect(page.locator('.calendar-task.completed')).toHaveCSS('border-left-color', 'rgb(83, 113, 166)');
  });
});

test('ca đi làm gọn, không chiếm cột của cuộc họp và giữ đúng giờ sau khi mở lại', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await create(page, 'Đi làm', '08:00', '17:00');
  await create(page, 'Họp', '09:00', '10:00');
  await page.reload();
  const shift = page.locator('.work-shift');
  const meeting = page.locator('.calendar-task').filter({ hasText: 'Họp' });
  for (const width of [1440, 390, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(shift).toHaveCSS('height', '56px');
    await expect(shift.locator('.task-time span').last()).toBeVisible();
    await expect(shift.locator('.task-time')).toHaveText('08:00–17:00');
    await expect(shift).toBeVisible();
    await expect.poll(() => shift.locator('.task-open').evaluate(el => el.scrollHeight <= el.clientHeight)).toBe(true);
    await expect(meeting).toHaveCSS('top', '144px');
    expect(await meeting.evaluate(el => (el as HTMLElement).style.width)).toBe('100%');
    expect((await shift.boundingBox())!.y + 56).toBeLessThanOrEqual((await page.locator('.calendar-grid').boundingBox())!.y);
  }
  await shift.locator('.task-open').click();
  await expect(page.getByRole('dialog', { name: 'Sửa việc' })).toBeVisible();
  await expect(page.getByLabel('Giờ bắt đầu')).toHaveValue('08:00');
  await expect(page.getByLabel('Giờ kết thúc')).toHaveValue('17:00');
  await page.getByLabel('Giờ kết thúc').fill('09:00');
  await page.locator(editorSubmit).click();
  await expect(shift).toHaveCount(0);
  await expect(page.locator('.calendar-task').filter({ hasText: 'Đi làm' })).toHaveCSS('height', '48px');
});

test('tám màu công việc có nền riêng cả sáng và tối', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 10, 26, 18));
  await page.goto('/');
  const colors = ['blue', 'green', 'orange', 'purple', 'cyan', 'slate', 'lavender', 'rose'];
  for (const [i, color] of colors.entries()) {
    await create(page, color, (10+i)+':00', (11+i)+':00', color);
  }
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => document.documentElement.dataset.theme = value, theme);
    const fills = await page.locator('.calendar-task').evaluateAll(cards =>
      cards.map(card => getComputedStyle(card).backgroundColor));
    expect(new Set(fills).size).toBe(8);
    expect(fills).not.toContain('rgba(0, 0, 0, 0)');
  }

  const first = page.locator('.calendar-task').filter({ hasText: 'blue' });
  const green = await page.locator('[data-color="green"]').evaluate(el => getComputedStyle(el).backgroundColor);
  await first.locator('.task-open').click();
  await expect(page.getByRole('dialog', { name: 'Sửa việc' })).toBeVisible();
  await page.getByLabel('Màu', { exact: true }).selectOption('green');
  await page.locator(editorSubmit).click();
  await expect(first).toHaveCSS('background-color', green);
  await page.reload();
  await expect(first).toHaveAttribute('data-color', 'green');
});
