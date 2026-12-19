import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed } from './seed-expenses';

for (const width of [320, 390, 768, 1024, 1440]) {
  test('B+ · tổng, lọc, lịch và lưu dữ liệu ' + width, async ({ page }) => {
    const desktop = width >= 1024;
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && m.text().includes('Content Security Policy'))
        errors.push(m.text());
    });
    await page.setViewportSize({ width, height: 900 });
    await page.clock.setFixedTime(new Date('2026-12-02T16:54:00+07:00'));
    await page.emulateMedia({ colorScheme: [390, 1024].includes(width) ? 'dark' : 'light' });
    await page.goto('/chi-tieu');
    await expect(page.locator('.empty')).toContainText('Chưa có khoản chi');
    await seed(page);
    const stats = page.locator('.stats');
    await expect(stats).toContainText('152.000 đ');
    await expect(stats).toContainText('4.903 đ');
    await expect(stats).toContainText('3/31');
    await expect(page.locator('.finance')).toHaveCSS('display', desktop ? 'grid' : 'flex');
    await expect(page.locator('circle[stroke-dasharray]')).toHaveCount(2);
    const food = page.locator('[data-category="food"]');
    await expect(food).toContainText('117.000 đ');
    await expect(food).toContainText('77%');
    await expect(page.locator('.legend button')).toHaveCount(7);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    if (width === 390 || width === 1440) {
      const audit = await new AxeBuilder({ page }).analyze();
      expect(
        audit.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
      ).toEqual([]);
    }
    await food.press('Enter');
    await expect(page.locator('.match')).toHaveCount(3);
    await expect(page.locator('.finance-ring b')).toHaveText('117.000 đ');
    await page.getByText('Bỏ lọc ×').click();
    if (desktop) await expect(page.locator('.expense-day')).toHaveCount(7);
    await page.getByRole('button', { name: desktop ? 'Tháng' : 'Theo ngày', exact: true }).click();
    await expect(page.locator('.month-day')).toHaveCount(31);
    const weeks = page.locator('.week-sum');
    await expect(weeks).toHaveCount(5);
    await expect(weeks.first()).toHaveAttribute('title', '112.000 đ');
    await expect(weeks.last()).toHaveAttribute('title', '40.000 đ');
    await expect(page.locator('.sheet-totals')).toContainText('152.000 đ');
    await page.locator('.schedule').screenshot({ path: 'tmp/ledger-' + width + '.png' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.locator('[data-month-date="2026-12-01"]').click();
    await expect(page.locator('.details')).toContainText('77.000 đ');
    await page
      .locator('.details')
      .getByRole('button', { name: 'Sửa', exact: true })
      .first()
      .click();
    await page.getByLabel('Số tiền VND').fill('23000');
    await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
    await expect(stats).toContainText('155.000 đ');
    await page.reload();
    if (!desktop) await page.getByRole('button', { name: 'Theo nhóm', exact: true }).click();
    await expect(food).toContainText('120.000 đ');
    if (!desktop) {
      await page.getByRole('button', { name: 'Tháng trước', exact: true }).click();
      await expect(stats).toContainText('400.000 đ');
      await expect(page.locator('.finance-ring circle')).toHaveCount(1);
    }
    expect(errors).toEqual([]);
  });
}
for (const width of [390, 1366]) {
  test('Thu nhập và ngân sách tách biệt với chi tiêu ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 920 });
    await page.clock.setFixedTime(new Date('2026-12-02T16:54:00+07:00'));
    await page.emulateMedia({ colorScheme: width === 390 ? 'dark' : 'light' });
    await page.goto('/chi-tieu');
    await expect(page.locator('.stats')).toBeVisible();
    await seed(page);
    const stats = page.locator('.stats');
    await expect(stats).toContainText('152.000 đ');
    await page.getByRole('button', { name: 'Thiết lập', exact: true }).click();
    await page.getByLabel('Hạn mức VND').fill('150.000');
    await page.getByLabel(/Áp dụng cả/).check();
    await page.getByText('Lưu ngân sách', { exact: true }).click();
    await expect(stats).toContainText('Vượt 2.000 đ');
    await page.getByRole('button', { name: '+ Thêm khoản chi', exact: true }).click();
    await page.getByRole('button', { name: 'Thu nhập', exact: true }).click();
    await page.getByLabel('Nội dung', { exact: true }).fill('Lương tháng 12');
    await page.getByLabel('Số tiền VND').fill('18000000');
    await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
    await expect(stats).toContainText('17.848.000 đ');
    await expect(page.locator('.finance-ring b')).toHaveText('152.000 đ');
    await page.reload();
    await expect(stats).toContainText('Vượt 2.000 đ');
    await expect(stats).toContainText('17.848.000 đ');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.screenshot({ path: 'tmp/wave2-' + width + '.png', fullPage: true });
    const audit = await new AxeBuilder({ page }).analyze();
    expect(
      audit.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);
    await page.locator('.income-total').click();
    await page.locator('.stats .match').first().click();
    await page.getByLabel('Số tiền VND').fill('12000000');
    await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
    await expect(stats).toContainText('11.848.000 đ');
    await page.locator('.stats .match').first().click();
    await page.locator('form.record-editor').getByText('Xóa', { exact: true }).click();
    await expect(stats).toContainText('Chưa ghi thu');
    await page.getByText('Hoàn tác', { exact: true }).click();
    await expect(stats).toContainText('11.848.000 đ');
    await page.locator('.budget-edit').click();
    await page.getByText('Bỏ hạn mức', { exact: true }).click();
    await expect(stats).toContainText('Thiết lập');
    if (width > 1023) await page.getByRole('button', { name: 'Tháng', exact: true }).click();
    await page.getByRole('button', { name: 'Tháng sau', exact: true }).click();
    await expect(stats).toContainText('Còn 150.000 đ');
    await expect(stats).toContainText('Chưa ghi thu');
  });
}

for (const width of [390, 1366]) {
  test('Ẩn số tiền kể cả nhãn và ghi nhớ chế độ lịch ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.clock.setFixedTime(new Date('2026-12-02T16:54:00+07:00'));
    await page.goto('/chi-tieu');
    await expect(page.locator('.stats')).toBeVisible();
    await seed(page);
    await page.getByRole('button', { name: 'Thiết lập', exact: true }).click();
    await page.getByLabel('Hạn mức VND').fill('345000');
    await page.getByText('Lưu ngân sách', { exact: true }).click();
    await expect(page.locator('.stats')).toContainText('345.000');
    await page.getByRole('button', { name: 'Ẩn số tiền' }).click();
    const masked = async () => {
      await expect(page.locator('.stats')).toContainText('••••');
      expect(await page.locator('app-finance-dashboard').innerHTML()).not.toMatch(
        /(?:345|152|117|193|77|40|35|20|75)\.000|\d+\s*đ\b|\d+k\b/,
      );
    };
    await masked();
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await page.locator('[data-category=food]').press('Enter');
    await expect(page.locator('.match')).toHaveCount(3);
    await masked();
    await page.locator('[data-category=food]').press('Escape');
    await expect(page.locator('.match')).toHaveCount(0);
    expect(requests).toEqual([]);
    await page
      .getByRole('button', { name: width < 1024 ? 'Theo ngày' : 'Tháng', exact: true })
      .click();
    await expect(page.locator('.month-day')).toHaveCount(31);
    await masked();
    await page.reload();
    await expect(page.locator('.month-day')).toHaveCount(31);
    await masked();
    await page.getByRole('button', { name: 'Hiện số tiền' }).click();
    await expect(page.locator('.stats')).toContainText('152.000 đ');
  });
}

for (const width of [320, 1920]) {
  test('Nhập nhanh cuộn cùng trang Chi tiêu ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await page.goto('/chi-tieu');
    const bar = page.locator('.expense-dashboard .capture-bar');
    if (width < 1024) await bar.getByRole('button', { name: 'Nhập nhanh' }).click();
    const field = bar.getByRole('textbox', { name: 'Nhập nhanh' });
    await expect(field).toBeVisible();
    await expect(page.locator('.quick-panel')).toHaveCSS('position', 'static');
    await expect(page.locator('.quick-shade')).toHaveCount(0);
    const top = await field.evaluate((node) => node.getBoundingClientRect().top);
    await page.evaluate(() => window.scrollBy(0, 100));
    await expect.poll(() => field.evaluate((node) => node.getBoundingClientRect().top)).toBeLessThan(top);
    await field.fill('Ăn sáng 40k');
    await field.press('Enter');
    await expect(page.locator('.stats')).toContainText('40.000');
  });
}

test('Tổng quan và biểu đồ cuộn cùng lịch chi tiêu', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 847 });
  await page.clock.setFixedTime(new Date('2026-12-02T16:54:00+07:00'));
  await page.goto('/chi-tieu');
  await expect(page.locator('.empty')).toContainText('Chưa có khoản chi');
  await seed(page);
  const panels = page.locator('.finance > :is(.stats, .breakdown, .schedule)');
  await expect(panels).toHaveCount(3);
  await expect(page.locator('.stats')).toContainText('152.000');
  const positions = () =>
    panels.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top + window.scrollY));
  const initial = await positions();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect(page.locator('.stats')).toHaveCSS('position', 'static');
  await expect(page.locator('.breakdown')).toHaveCSS('position', 'static');
  expect(await positions()).toEqual(initial);
});

for (const width of [320, 390, 430]) {
  test('Tiêu đề và điều hướng cuộn cùng trang Chi tiêu ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto('/chi-tieu');
    await expect(page.locator('.capture-bar')).toBeVisible();
    const heading = page.locator('.expense-heading');
    const tabs = page.locator('.mobile-tabs');
    await expect(heading).toBeInViewport();
    await expect(tabs).not.toBeInViewport();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(tabs).toBeInViewport({ ratio: 0.95 });
    await expect(heading).not.toBeInViewport();
    await tabs.getByRole('button', { name: 'Việc có lịch' }).click();
    await expect(tabs).toHaveCSS('position', 'fixed');
  });
}
