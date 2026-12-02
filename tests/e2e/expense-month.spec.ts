import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
async function seed(page: Page) {
  await page.evaluate(async () => {
    const request = indexedDB.open('lich-ai');
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(['expenses', 'settings'], 'readwrite');
        const rows = [
          { id: 'breakfast', date: '2026-12-01', text: 'Ăn sáng', amount: 20000, category: 'food' },
          { id: 'lunch', date: '2026-12-01', text: 'Ăn trưa', amount: 57000, category: 'food' },
          { id: 'bus', date: '2026-12-02', text: 'Đi xe', amount: 35000, category: 'transport' },
          { id: 'dinner', date: '2026-12-31', text: 'Ăn tối', amount: 40000, category: 'food' },
          {
            id: 'previous',
            date: '2026-11-30',
            text: 'Tháng trước',
            amount: 400000,
            category: 'other',
          },
        ];
        for (const row of rows)
          tx.objectStore('expenses').put({
            ...row,
            createdBy: 'manual',
            rev: 1,
            createdAt: '2026-12-01T01:00:00Z',
            updatedAt: '2026-12-01T01:00:00Z',
          });
        tx.objectStore('settings').put({ key: 'dataRev', value: 100 });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  });
  await page.reload();
}
for (const width of [320, 390, 430]) {
  test(`tổng quan tháng ${width}px: đủ ngày, tổng từng ngày và nhóm ngay bên dưới`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.clock.setFixedTime(new Date('2026-12-02T16:54:00+07:00'));
    await page.goto('/chi-tieu');
    await expect(page.locator('.month-day')).toHaveCount(31);
    await seed(page);
    await expect(page.locator('.month-total-card strong')).toHaveText('152.000 đ');
    await expect(page.locator('.month-statistics')).toContainText('3/31');
    await expect(page.locator('.month-statistics')).toContainText('4.903 đ');
    await expect(page.locator('[data-month-date="2026-12-01"] .month-day-amount')).toHaveText(
      '77k',
    );
    await expect(page.locator('[data-month-date="2026-12-02"] .month-day-amount')).toHaveText(
      '35k',
    );
    await expect(page.locator('[data-month-date="2026-12-03"] .month-day-amount')).toHaveText('');
    await expect(page.locator('[data-month-date="2026-12-01"]')).toHaveAccessibleName(
      '77k 1, ngày 01/12/2026: 77.000 đ, xem khoản chi',
    );
    await expect(page.locator('.expense-summary [data-category="food"] td')).toHaveText(
      '117.000 đ',
    );
    await expect(page.locator('.expense-summary [data-category="transport"] td')).toHaveText(
      '35.000 đ',
    );
    await expect(page.getByRole('button', { name: 'Tuần trước', exact: true })).toHaveCount(0);
    await expect(page.locator('.expense-day-details')).toHaveCount(0);
    await expect(page.locator('.expense-month-grid')).toHaveCSS('display', 'grid');
    await expect(page.locator('.month-day').first()).toHaveCSS('height', '48px');
    const month = (await page.locator('.expense-month').boundingBox())!;
    const groups = (await page.locator('.expense-summary').boundingBox())!;
    expect(month.y + month.height).toBeLessThan(groups.y);
    expect(month.y + month.height).toBeLessThan(844);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.screenshot({ path: `tmp/expense-month-${width}-dark.png` });
    const audit = await new AxeBuilder({ page }).analyze();
    expect(
      audit.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);
  });
}

test('chạm ngày để sửa khoản chi, tổng ngày/tháng/nhóm cùng cập nhật và lưu sau reload', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date('2026-12-02T16:54:00+07:00'));
  await page.goto('/chi-tieu');
  await expect(page.locator('.month-day')).toHaveCount(31);
  await seed(page);
  await page.locator('[data-month-date="2026-12-01"]').click();
  const details = page.getByRole('region', { name: 'Khoản chi ngày đang chọn', exact: true });
  await expect(details).toBeInViewport();
  await expect(details).toContainText('Ăn sáng');
  await expect(details).toContainText('Ăn trưa');
  await details.getByRole('button', { name: 'Sửa', exact: true }).first().click();
  await expect(page.getByLabel('Nội dung', { exact: true })).toBeInViewport();
  await page.getByLabel('Số tiền VND').fill('23000');
  await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  await expect(page.locator('.month-total-card strong')).toHaveText('155.000 đ');
  await expect(page.locator('[data-month-date="2026-12-01"] .month-day-amount')).toHaveText('80k');
  await expect(page.locator('.expense-summary [data-category="food"] td')).toHaveText('120.000 đ');
  await page.getByRole('button', { name: 'Về tổng quan', exact: true }).click();
  await expect(page.locator('.expense-day-details')).toHaveCount(0);
  await expect(page.locator('.expense-month')).toBeInViewport();
  await page.reload();
  await expect(page.locator('.month-total-card strong')).toHaveText('155.000 đ');
  await expect(page.locator('.expense-day-details')).toHaveCount(0);
});

test('đổi tháng qua năm, tháng trống và tháng hai năm nhuận', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date('2026-12-02T16:54:00+07:00'));
  await page.goto('/chi-tieu');
  await expect(page.locator('.month-day')).toHaveCount(31);
  await seed(page);
  await page.getByRole('button', { name: 'Tháng trước', exact: true }).click();
  await expect(page.locator('.month-day')).toHaveCount(30);
  await expect(page.locator('.month-total-card strong')).toHaveText('400.000 đ');
  await page.getByRole('button', { name: 'Tháng sau', exact: true }).click();
  await page.getByRole('button', { name: 'Tháng sau', exact: true }).click();
  await expect(page.locator('.expense-month-navigation h3')).toHaveText('Tháng 1/2027');
  await expect(page.locator('.month-total-card strong')).toHaveText('0 đ');
  await expect(page.locator('.expense-summary tfoot td')).toHaveText('0 đ');
  await page.getByRole('button', { name: 'Tháng này', exact: true }).click();
  await expect(page.locator('.expense-month-navigation h3')).toHaveText('Tháng 12/2026');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByLabel('Ngày đang chọn', { exact: true }).fill('29/02/2024');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.month-day')).toHaveCount(29);
  await expect(page.locator('[data-month-date="2024-02-29"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Tháng sau', exact: true }).click();
  await page.getByRole('button', { name: 'Tháng trước', exact: true }).click();
  await expect(page.locator('[data-month-date="2024-02-29"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('giao diện sáng, tháng sáu hàng và số tiền triệu vẫn rõ trên iPhone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date('2026-12-02T16:54:00+07:00'));
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/chi-tieu');
  await expect(page.locator('.month-day')).toHaveCount(31);
  for (let i = 0; i < 4; i++)
    await page.getByRole('button', { name: 'Tháng trước', exact: true }).click();
  await expect(page.locator('.expense-month-navigation h3')).toHaveText('Tháng 8/2026');
  await expect(page.locator('.expense-month-grid').locator(':scope > *')).toHaveCount(42);
  await page.getByRole('button', { name: '+ Thêm khoản chi', exact: true }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Khoản chi tháng tám');
  await page.getByLabel('Số tiền VND').fill('1250000');
  await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  await expect(page.locator('[data-month-date="2026-08-02"] .month-day-amount')).toHaveText(
    '1,25tr',
  );
  const month = (await page.locator('.expense-month').boundingBox())!;
  const tabs = (await page.locator('.mobile-tabs').boundingBox())!;
  expect(month.y + month.height).toBeLessThanOrEqual(tabs.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(page.locator('.notice')).toHaveCount(0);
  await page.screenshot({ path: 'tmp/expense-month-reference-light.png' });
  const audit = await new AxeBuilder({ page }).analyze();
  expect(audit.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual(
    [],
  );
});
