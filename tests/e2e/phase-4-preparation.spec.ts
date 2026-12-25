import { editorSubmit } from '../editor-selectors';
import { expect, test } from '@playwright/test';
test('tự cuộn hai mép khi kéo, dừng tại giới hạn và chưa thả chưa ghi', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1440, height: 720 });
  await page.clock.install({ time: new Date('2026-11-23T12:00:00+07:00') });
  await page.goto('/');
  if (page.viewportSize()!.width >= 1024) await page.getByLabel('Mật độ lịch').selectOption('standard');
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Cuộn sát mép');
  await page.getByLabel('Giờ bắt đầu').fill('07:00');
  await page.getByLabel('Giờ kết thúc').fill('09:00');
  await page.locator(editorSubmit).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('Đã lưu');
  await page.clock.runFor(5000);
  await page.clock.resume();
  const second = await context.newPage();
  await second.goto('/');
  await second.getByRole('textbox', { name: 'Ngày đang chọn', exact: true }).fill('23/11/2026');
  await page.bringToFront();
  await expect(page.getByRole('status')).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  const grid = page.locator('.calendar-scroll');
  const rect = await grid.boundingBox(),
    task = await page.locator('.task-open').boundingBox();
  if (!rect || !task) throw new Error('Không có lưới');
  await page.mouse.move(task.x + task.width / 2, task.y + 12);
  await page.mouse.down();
  // The calendar now scrolls with the document. The quick panel sits beside it.
  const lower = 710;
  const bounds = () =>
    grid.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return { top: Math.round(box.top), bottom: Math.round(box.bottom - window.innerHeight) };
    });
  expect((await bounds()).bottom).toBeGreaterThan(288);
  await page.mouse.move(task.x + task.width / 2, lower, { steps: 10 });
  await expect.poll(async () => (await bounds()).bottom).toBe(0);
  expect((await bounds()).top).toBeLessThan(0);
  await page.mouse.move(task.x + task.width / 2, 10, { steps: 10 });
  await expect.poll(async () => (await bounds()).top).toBe(0);
  await page.mouse.move(task.x + task.width / 2, lower, { steps: 10 });
  await expect.poll(async () => (await bounds()).bottom).toBe(0);
  await expect(second.locator('.task-time')).toHaveText('07:00–09:00');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(second.locator('.task-time')).toHaveText('07:00–09:00');
});
test('route chậm giữ tuần, ngày, nháp và lịch sử; mở trực tiếp và quay lại', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Ngày đang chọn', exact: true }).fill('28/11/2026');
  await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await expect(page).toHaveURL(/\/note$/);
  await page.getByRole('button', { name: '+ Ghi chú' }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Nháp route');
  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Thay đổi chưa lưu' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Tiếp tục sửa', exact: true }).click();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Nháp route');
  await page.evaluate(() => history.back());
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Tiếp tục sửa', exact: true }).click();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Nháp route');
  await page.locator(editorSubmit).click();
  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  await expect(page).toHaveURL(/\/chi-tieu$/);
  await expect(page.locator('[data-month-date="2026-11-28"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.settings-toggle').click();
  await page.getByRole('button', { name: /Dữ liệu và sao lưu/ }).click();
  await expect(page).toHaveURL(/\/sao-luu$/);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Xuất bản sao' })).toBeVisible();
  await page.getByRole('button', { name: 'Việc có lịch', exact: true }).click();
  await expect(page.locator('.calendar')).toBeVisible();
});
