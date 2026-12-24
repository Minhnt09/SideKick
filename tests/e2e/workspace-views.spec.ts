import { test, expect } from '@playwright/test';
import { editorSubmit } from '../editor-selectors';
import { seed } from './seed-expenses';

test('ca làm, tập trung, hoàn thành và màu tự đặt', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 24, 9, 15));
  await page.goto('/');
  const quick = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await quick.fill('đi làm từ 8h sáng đến 5h chiều');
  await quick.press('Enter');
  const shift = page.locator('.work-shift');
  await expect(shift).toHaveCount(1);
  await page.getByLabel('Mở rộng ca làm').click();
  await expect(shift).toHaveCount(0);
  await page.getByLabel('Thu gọn ca làm').click();
  await expect(shift).toHaveCount(1);
  await page.getByRole('button', { name: '+ Thêm việc' }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Duyệt giao diện');
  await page.getByLabel('Giờ bắt đầu').fill('09:00');
  await page.getByLabel('Giờ kết thúc').fill('10:00');
  await page.locator('.swatches [data-color=rose]').click();
  await page.locator('.palette summary').click();
  const label = page.locator('.palette input');
  await label.fill('Ưu tiên');
  await label.press('Enter');
  await page.locator(editorSubmit).click();
  await expect(page.locator('.calendar-task[data-color=rose]')).toHaveCount(1);
  await page.reload();
  await page.getByRole('button', { name: 'Tập trung', exact: true }).click();
  const focus = page.locator('.focus-view');
  await expect(focus.locator('h2')).toHaveText('Duyệt giao diện');
  await expect(focus).toContainText('Còn 45 phút');
  await focus.locator('.finish').click();
  await expect(focus.locator('h2')).toHaveText('đi làm', { ignoreCase: true });
  await page.keyboard.press('Escape');
  await expect(focus).not.toBeVisible();
  await page.getByRole('button', { name: '+ Thêm việc' }).click();
  await expect(page.locator('.swatches [data-color=rose]')).toHaveAttribute(
    'aria-label',
    'Ưu tiên',
  );
});

test('Kanban kéo thả, đổi trạng thái trên điện thoại và lưu sau tải lại', async ({ page }) => {
  await page.goto('/chua-xep-lich');
  const add = page.getByLabel('Tên việc mới');
  await add.fill('Chốt lịch');
  await add.press('Enter');
  await expect(page.locator('tbody .record')).toHaveCount(1);
  await page.locator('.mode-switch').click();
  const cols = page.locator('.board-column');
  await cols.nth(0).locator('article').dragTo(cols.nth(1));
  await expect(cols.nth(1)).toContainText('Chốt lịch');
  await page.setViewportSize({ width: 390, height: 860 });
  await cols.nth(1).locator('select').selectOption('3');
  await expect(cols.nth(3)).toContainText('Chốt lịch');
  await page.reload();
  await page.locator('.mode-switch').click();
  await expect(cols.nth(3)).toContainText('Chốt lịch');
  await cols.nth(3).locator('select').selectOption('2');
  await expect(cols.nth(2)).toContainText('Chốt lịch');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('ghim, ẩn cột và viết toàn màn hình không mất bản nháp', async ({ page }) => {
  await page.goto('/note');
  await page.getByLabel('Tên', { exact: true }).fill('Lưu ý');
  await page.locator('.note-save').click();
  await page.locator('.note-menu summary').click();
  await page.getByRole('button', { name: 'Ghim', exact: true }).click();
  await page.reload();
  await expect(page.locator('.note-open strong')).toContainText('★');
  await page.locator('.note-open').click();
  const body = page.getByLabel('Nội dung', { exact: true });
  await body.fill('Đang viết');
  await page.getByText('Ẩn danh sách', { exact: true }).click();
  await expect(page.locator('.notes-sidebar')).toBeHidden();
  await page.getByLabel('Toàn màn hình', { exact: true }).click();
  await expect(page.locator('.app-header')).toBeHidden();
  await body.press('Escape');
  await page.getByText('Hiện danh sách', { exact: true }).click();
  await expect(page.locator('.notes-sidebar')).toBeVisible();
  await expect(body).toHaveValue('Đang viết');
});

test('so sánh tháng và màu chi tiêu tuân theo nút ẩn tiền', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 2, 12));
  await page.goto('/chi-tieu');
  await expect(page.locator('.month-day')).toHaveCount(31);
  await seed(page);
  await expect(page.locator('.comparison')).toContainText('giảm 248.000 đ');
  await expect(page.locator('.latest button')).toHaveCount(4);
  const day = page.locator('[data-month-date="2026-12-01"]');
  await expect(day).toHaveCSS('--heat', '40%');
  await page.locator('.privacy-toggle').click();
  await expect(page.locator('.comparison,.latest')).toHaveCount(0);
  expect(await day.evaluate((el) => getComputedStyle(el).getPropertyValue('--heat'))).toBe('');
});
