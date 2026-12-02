import { test, expect } from '@playwright/test';
import { reviewPath } from './review-output';
for (const width of [390, 1440])
  for (const theme of ['light', 'dark'] as const)
    test(`ảnh v0.2 ${width} ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.clock.setFixedTime(new Date('2026-11-30T12:00:00+07:00'));
      await page.goto('/');
      await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
      await page.getByLabel('Tên', { exact: true }).fill('Học dịch vụ');
      await page.getByLabel('Giờ bắt đầu').fill('07:00');
      await page.getByLabel('Giờ kết thúc').fill('09:00');
      await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
      await expect(page.locator('form.form-panel')).toHaveCount(0);
      await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
      await page.getByRole('button', { name: '+ Thêm khoản chi' }).click();
      await page.getByLabel('Nội dung', { exact: true }).fill('Ăn cơm');
      await page.getByLabel('Số tiền VND').fill('40000');
      await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
      await expect(page.locator('form.form-panel')).toHaveCount(0);
      await page.getByRole('button', { name: 'Việc có lịch', exact: true }).click();
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: reviewPath(`v0.2/${width}-${theme}-calendar.png`),
        fullPage: false,
      });
      if (width === 1440)
        await page
          .getByRole('region', { name: 'Vùng phụ lịch' })
          .screenshot({ path: reviewPath(`v0.2/${theme}-sidebar.png`) });
      if (width === 390)
        await page.getByRole('button', { name: 'Nhập nhanh', exact: true }).click();
      await page
        .getByRole('textbox', { name: 'Nhập nhanh', exact: true })
        .fill('7h ăn sáng hết 40k');
      await page.getByRole('textbox', { name: 'Nhập nhanh', exact: true }).press('Enter');
      await expect(page.getByRole('region', { name: 'Thanh Nhập nhanh' })).toContainText(
        'Bạn muốn',
      );
      await page.screenshot({
        path: reviewPath(`v0.2/${width}-${theme}-quick.png`),
        fullPage: false,
      });
    });
