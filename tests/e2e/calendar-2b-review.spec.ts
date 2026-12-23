import { editorSubmit } from '../editor-selectors';
import { reviewPath } from './review-output';
import { expect, test } from '@playwright/test';
test('ảnh 2b nhiều việc trùng giờ ở tám cấu hình', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-29T12:00:00+07:00') });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const samples = [
    ['Họp nhóm', '07:00', '10:00', 'blue'],
    ['Đọc tài liệu', '07:00', '09:30', 'green'],
    ['Soát hóa đơn', '07:00', '09:00', 'orange'],
    ['Viết ghi chú', '07:15', '08:30', 'purple'],
    ['Học tiếng Việt', '08:00', '09:00', 'cyan'],
    ['Việc một phút', '10:00', '10:01', 'slate'],
  ];
  for (const [title, start, end, color] of samples) {
    await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
    await page.getByLabel('Tên', { exact: true }).fill(title);
    await page.getByLabel('Giờ bắt đầu').fill(start);
    await page.getByLabel('Giờ kết thúc').fill(end);
    await page.getByLabel('Màu', { exact: true }).selectOption(color);
    await page.locator(editorSubmit).click();
    await expect(page.locator('form.form-panel')).toHaveCount(0);
  }
  await page.clock.runFor(5000);
  await expect(page.getByRole('status')).toHaveCount(0);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const [width, height] of [
      [390, 844],
      [768, 1024],
      [1024, 900],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('.overlap-label')).toHaveText(width < 1024 ? '+3 việc' : '+4 việc');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: reviewPath('phase-2b/' + width + '-' + colorScheme + '.png'),
        fullPage: true,
      });
    }
  }
});
