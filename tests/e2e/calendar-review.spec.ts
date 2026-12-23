import { editorSubmit } from '../editor-selectors';
import { reviewPath } from './review-output';
import { expect, test } from '@playwright/test';

test('ảnh lịch 2a ở 390, 768, 1024 và 1440 sáng/tối', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-29T12:00:00+07:00') });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const samples = [
    ['23/11/2026', 'Họp nhóm', '06:30', '07:30', 'blue'],
    ['24/11/2026', 'Đọc tài liệu', '07:30', '08:30', 'green'],
    ['25/11/2026', 'Soát hóa đơn', '09:00', '10:00', 'orange'],
    ['26/11/2026', 'Viết ghi chú', '08:00', '09:00', 'purple'],
    ['27/11/2026', 'Học tiếng Việt', '07:00', '08:00', 'cyan'],
    ['28/11/2026', 'Lên kế hoạch', '10:00', '11:00', 'slate'],
    ['29/11/2026', 'Đi bộ buổi sáng', '06:30', '07:30', 'green'],
    ['29/11/2026', 'Đọc một trang', '08:00', '08:01', 'blue'],
  ];
  for (const [date, title, start, end, color] of samples) {
    await page.getByLabel('Ngày đang chọn', { exact: true }).fill(date);
    await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
    await page.getByLabel('Tên', { exact: true }).fill(title);
    await page.getByLabel('Giờ bắt đầu', { exact: true }).fill(start);
    await page.getByLabel('Giờ kết thúc', { exact: true }).fill(end);
    await page.getByLabel('Màu', { exact: true }).selectOption(color);
    await page.locator(editorSubmit).click();
    if (title === 'Viết ghi chú' || title === 'Đi bộ buổi sáng') {
      await page
        .locator('.record')
        .filter({ hasText: title })
        .getByRole('button', { name: 'Tích xong', exact: true })
        .click();
    }
  }
  await page.getByRole('button', { name: 'Hôm nay', exact: true }).click();
  // Hide the success toast through its real five-second lifetime.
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
      await expect(page.locator('.calendar-lane:visible')).toHaveCount(width < 1024 ? 1 : 7);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: reviewPath('phase-2a/' + width + '-' + colorScheme + '.png'),
        fullPage: true,
      });
    }
  }
});
