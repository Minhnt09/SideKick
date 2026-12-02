import { reviewPath } from './review-output';
import { expect, test } from '@playwright/test';
test('ảnh Nhập nhanh hỏi lại, lỗi gợi ý và thành công ở tám cấu hình', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-27T16:00:00+07:00') });
  await page.goto('/');
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const [width, height] of [
      [390, 844],
      [768, 1024],
      [1024, 900],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      await page.evaluate(() => window.scrollTo(0, 0));
      const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
      if (width < 1024 && !(await input.isVisible()))
        await page.getByRole('button', { name: 'Nhập nhanh', exact: true }).click();
      await page.evaluate(() => document.fonts.ready);
      const panel = page.getByRole('region', { name: 'Thanh Nhập nhanh' });
      for (const [state, command] of [
        ['question', '7h ăn sáng hết 40k'],
        ['error', 'abracadabra'],
        ['success', 'Thêm việc gửi báo giá'],
      ]) {
        await input.fill(command);
        await input.press('Enter');
        if (state === 'question')
          await expect(
            panel.getByRole('button', { name: 'Ghi chi tiêu', exact: true }),
          ).toBeVisible();
        if (state === 'error') {
          await expect(panel.getByRole('alert')).toContainText('Lỗi:');
          await expect(panel.locator('.quick-suggestions button')).toHaveCount(3);
        }
        if (state === 'success')
          await expect(page.getByRole('button', { name: 'Hoàn tác', exact: true })).toBeEnabled();
        await page.evaluate(
          () =>
            new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
        );
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await page.screenshot({
          path: reviewPath('phase-4/' + width + '-' + colorScheme + '-' + state + '.png'),
          fullPage: false,
        });
        if (state === 'success') {
          await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
          await expect(page.getByRole('status')).toContainText('Đã hoàn tác.');
          await page.clock.runFor(5000);
          await expect(page.getByRole('status')).toHaveCount(0);
        }
      }
    }
  }
});
