import { expect, test, type Page } from '@playwright/test';

async function create(page: Page, title: string, start: string, end: string) {
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill(title);
  await page.getByLabel('Giờ bắt đầu').fill(start);
  await page.getByLabel('Giờ kết thúc').fill(end);
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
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
    await page.mouse.click(box.x + box.width / 2, box.y + 60);
    await expect(page.getByLabel('Giờ bắt đầu')).toHaveValue('07:15');
  });
}

test('việc trước 06:00 vẫn trong danh sách, việc qua 06:00 được cắt đúng vị trí', async ({ page }) => {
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
  await page.getByRole('button', { name: 'Xem danh sách việc' }).click();
  await expect(page.locator('.daily-tasks')).toContainText('Việc sớm');
  await page.reload();
  await expect(page.locator('.calendar-task').filter({ hasText: 'Qua sáu giờ' })).toHaveCSS('top', '0px');
});
