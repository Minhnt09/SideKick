import { reviewPath } from './review-output';
import { expect, test } from '@playwright/test';
test('ảnh duyệt form giai đoạn 1 ở sáu cấu hình', async ({ page }) => {
  test.setTimeout(90000);
  for (const colorScheme of ['light', 'dark'] as const) {
    for (const [device, width, height] of [
      ['phone', 390, 844],
      ['tablet', 768, 1024],
      ['desktop', 1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto('/');
      for (const screen of ['Việc có lịch', 'Công việc', 'Chi tiêu', 'Ghi chú', 'Sao lưu']) {
        if (screen === 'Sao lưu') {
          await page.locator('.settings-toggle').click();
          await page.getByRole('button', { name: /Dữ liệu và sao lưu/ }).click();
        } else {
          await page.getByRole('button', { name: screen, exact: true }).click();
        }
        if (screen !== 'Sao lưu') {
          await page
            .getByRole('button', {
              exact: true,
              name:
                screen === 'Ghi chú'
                  ? '+ Ghi chú'
                  : screen === 'Chi tiêu'
                    ? '+ Thêm khoản chi'
                    : '+ Thêm việc',
            })
            .click();
        }
        await page.evaluate(() => {
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
          window.scrollTo(0, 0);
        });
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await page.screenshot({
          path: reviewPath(
            'phase-1/' +
              device +
              '-' +
              colorScheme +
              '-' +
              ['Việc có lịch', 'Công việc', 'Chi tiêu', 'Ghi chú', 'Sao lưu'].indexOf(screen) +
              '.png',
          ),
          fullPage: true,
        });
        if (screen === 'Ghi chú') await page.getByLabel('Tên', { exact: true }).press('Escape');
        else if (screen !== 'Sao lưu')
          await page.getByRole('button', { name: 'Bỏ thay đổi', exact: true }).click();
      }
    }
  }
});
