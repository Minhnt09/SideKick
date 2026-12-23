import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed } from './seed-expenses';

async function start(page: Page) {
  await page.goto('/');
  await expect(page.locator('.find-trigger')).toBeVisible();
}
const box = (page: Page) => page.getByRole('dialog', { name: 'Tìm kiếm và lịch sử' });
async function historyView(page: Page) {
  await page.locator('.find-trigger').click();
  await box(page).getByRole('button', { name: 'Lịch sử', exact: true }).click();
}
test('search offline by accent-free words, date, category and amount, open across routes and respect hidden amounts', async ({
  page,
  context,
}) => {
  await start(page);
  await seed(page);
  await page.goto('/chi-tieu');
  await expect(page.locator('.privacy-toggle')).toBeVisible();
  await page.keyboard.press('Control+k');
  const query = box(page).getByRole('searchbox');
  await expect(query).toBeFocused();
  await query.fill('an uong 01/12 57k');
  await expect(box(page).locator('.result')).toHaveCount(1);
  await expect(box(page)).toContainText('Ăn trưa');
  await page.keyboard.press('Escape');
  await page.locator('.privacy-toggle').click();
  await page.locator('.find-trigger').click();
  await query.fill('57.000');
  await expect(box(page)).toContainText('Không tìm thấy');
  await query.fill('an trua');
  await expect(box(page)).toContainText('••••');
  await expect(box(page)).not.toContainText('57.000');
  await page.keyboard.press('Escape');
  await page.locator('.privacy-toggle').click();
  await page.goto('/');
  await expect(page.locator('.find-trigger')).toBeVisible();
  await context.setOffline(true);
  await page.keyboard.press('Control+k');
  await query.fill('an trua');
  await query.press('Enter');
  await expect(page).toHaveURL(/chi-tieu/);
  await expect(page.locator('input[name=title]')).toHaveValue('Ăn trưa');
});
test('history restores a deleted task after reload, rejects repeat undo and keeps the original title', async ({
  page,
}) => {
  await start(page);
  const quick = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await quick.fill('7h30 mai đi học');
  await quick.press('Enter');
  await expect(page.locator('.notice')).toContainText('đi học');
  await page.locator('.find-trigger').click();
  await box(page).getByRole('searchbox').fill('di hoc');
  await box(page).locator('.result').click();
  await expect(page.locator('input[name=title]')).toHaveValue('đi học');

  await page
    .locator('form.record-editor')
    .getByRole('button', { name: 'Bỏ thay đổi', exact: true })
    .click();
  await page.locator('.daily-tasks .task-overflow summary').first().click();
  await page.locator('.daily-tasks button[aria-label="Xóa"]').first().click();
  await expect(page.locator('.notice')).toContainText('Đã xóa');
  await page.reload();
  await historyView(page);
  await box(page)
    .getByRole('button', { name: /Đã xóa.*đi học/ })
    .click();
  await expect(box(page)).toContainText('Sẽ khôi phục');
  await box(page).getByRole('button', { name: 'Khôi phục', exact: true }).click();
  await expect(box(page)).not.toBeVisible();
  await page.reload();
  await historyView(page);
  await expect(box(page)).not.toContainText('Đã xóa');
  await box(page)
    .getByRole('button', { name: /Đã thêm.*đi học/ })
    .click();
  await expect(box(page).getByRole('button', { name: 'Xác nhận hoàn tác' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await box(page).getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await expect(box(page).locator('.result')).toHaveCount(1);
  await expect(box(page)).toContainText('đi học');
});
for (const width of [320, 390, 1440])
  test('finder fits the header and passes accessibility checks ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: width === 390 ? 'light' : 'dark' });
    await start(page);
    await seed(page);
    await expect(page.locator('.find-trigger')).toBeVisible();
    await expect(page.locator('#selected-date-editor')).toBeVisible();
    expect(await page.locator('.app-header').evaluate((e) => e.clientHeight)).toBeLessThan(90);
    await page.locator('.find-trigger').click();
    await expect(box(page).locator('.result')).toHaveCount(5);
    expect(await box(page).evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    const a11y = await new AxeBuilder({ page }).include('app-finder').analyze();
    expect(a11y.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))).toEqual(
      [],
    );
    await page.keyboard.press('Escape');
    await expect(page.locator('.find-trigger')).toBeFocused();
  });
test('an untouched note editor never blocks search after reload and navigation', async ({ page }) => {
  await page.goto('/note');
  const title = page.getByLabel('Tên', { exact: true });
  await title.fill('Ghi chú riêng');
  await page.getByLabel('Nội dung', { exact: true }).fill('Địa điểm họp');
  await page.getByRole('button', { name: 'Lưu ngay', exact: true }).click();
  await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
  await page.reload();
  await expect(title).toBeVisible();
  await page.getByRole('button', { name: 'Việc có lịch', exact: true }).click();
  await page.locator('.find-trigger').click();
  await box(page).getByRole('searchbox').fill('dia diem');
  await box(page).locator('.result').click();
  await expect(title).toHaveValue('Ghi chú riêng');
  await historyView(page);
  await box(page).locator('.result').first().click();
  await box(page).getByText('Xác nhận hoàn tác').click();
  await expect(box(page)).toBeHidden();
  await expect(page.locator('.notes-sidebar')).not.toContainText('Ghi chú riêng');
});
