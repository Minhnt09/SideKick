import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const width of [320, 390, 430]) {
  test(`điện thoại ${width}px: lịch gọn, đổi ngày, giao diện và điều hướng`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.clock.setFixedTime(new Date('2026-12-02T16:09:00+07:00'));
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await expect(page.locator('.day-heading')).toHaveCount(7);
    await expect(page.locator('.date-number')).toHaveText('02');
    await expect(page.getByLabel('Ngày đang chọn', { exact: true })).toBeHidden();
    const grid = (await page.locator('.calendar-grid').boundingBox())!;
    expect(grid.y).toBeLessThan(350);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await expect(page.getByRole('button', { name: 'Tối', exact: true })).toBeHidden();
    await page.getByRole('button', { name: 'Đổi giao diện sáng tối' }).click();
    await page.getByRole('button', { name: 'Sáng', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByRole('button', { name: 'Tối', exact: true }).click();
    await page.getByRole('button', { name: 'Đổi giao diện sáng tối' }).click();
    await page.getByRole('button', { name: 'Đổi ngày', exact: true }).click();
    await page.getByLabel('Ngày đang chọn', { exact: true }).fill('03/12/2026');
    await expect(page.locator('.date-number')).toHaveText('03');
    await page.locator('.date-editor-toggle').click();
    await page.getByRole('button', { name: 'Hôm nay', exact: true }).click();
    await expect(page.locator('.date-number')).toHaveText('02');
    await page.getByRole('button', { name: 'Tuần sau', exact: true }).click();
    await expect(page.locator('.week-range')).toHaveText('07/12–13/12/2026');
    await page.getByRole('button', { name: 'Hôm nay', exact: true }).click();
    const audit = await new AxeBuilder({ page }).analyze();
    expect(
      audit.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);
    await page.getByRole('button', { name: 'Nhập nhanh', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Nhập nhanh', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Đóng Nhập nhanh', exact: true }).click();
    await page.locator('.mobile-tabs').getByRole('button', { name: 'Note', exact: true }).click();
    await expect(page.locator('.notes-layout')).toBeVisible();
    await page
      .locator('.mobile-tabs')
      .getByRole('button', { name: 'Việc có lịch', exact: true })
      .click();
    await expect(page.locator('.calendar')).toBeVisible();
    await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
    await page.getByLabel('Tên', { exact: true }).fill('Đi làm');
    await page.getByLabel('Giờ bắt đầu').fill('08:00');
    await page.getByLabel('Giờ kết thúc').fill('09:00');
    await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
    await expect(page.locator('.calendar-task')).toContainText('Đi làm');
    await page.locator('.calendar-task .task-check').click();
    await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1');
    await page.locator('.calendar-task .task-check').click();
    await expect(page.getByRole('progressbar')).toHaveAttribute('value', '0');
    await expect(page.locator('.notice')).toBeHidden({ timeout: 7000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `tmp/mobile-planner-${width}-dark.png` });
  });
}
