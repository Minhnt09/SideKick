import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const timezoneId = 'Asia/Ho_Chi_Minh';
const backupTime = new Date('2026-11-30T17:30:00Z');
test.use({ timezoneId });

test('xuất và khôi phục đủ ba bảng trên trình duyệt trống', async ({ page, browser }) => {
  await page.clock.setFixedTime(backupTime);
  await page.goto('/');
  await page.getByRole('button', { name: '+ Thêm việc' }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Có lịch');
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await page.getByRole('button', { name: 'Công việc', exact: true }).click();
  await page.getByRole('button', { name: '+ Thêm việc' }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Chưa có lịch');
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  await page.getByRole('button', { name: '+ Thêm khoản chi' }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Tiền điện');
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await page.getByRole('button', { name: 'Note', exact: true }).click();
  await page.getByRole('button', { name: '+ Ghi chú' }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Ghi chép');
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await page.getByRole('button', { name: 'Sao lưu', exact: true }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Xuất JSON' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('sidekick-sao-luu-2026-12-01.json');
  const file = await download.path();
  if (!file) throw new Error('Thiếu file xuất');
  const context = await browser.newContext({ timezoneId });
  const empty = await context.newPage();
  await empty.clock.setFixedTime(backupTime);
  await empty.goto('/');
  await empty.getByRole('button', { name: 'Sao lưu', exact: true }).click();
  await empty.getByLabel('Chọn bản sao').setInputFiles(file);
  await expect(empty.getByText('Việc có lịch: 1')).toBeVisible();
  await expect(empty.getByText('Việc chưa xếp lịch: 1')).toBeVisible();
  await expect(empty.getByText('Khoản chi: 1')).toBeVisible();
  await expect(empty.getByText('Ghi chú: 1')).toBeVisible();
  const safety = empty.waitForEvent('download');
  await empty.getByRole('button', { name: 'Thay thế toàn bộ' }).click();
  expect((await safety).suggestedFilename()).toBe('sidekick-sao-luu-2026-12-01.json');
  await expect(empty.getByRole('status')).toContainText('Đã khôi phục');
  for (const [screen, text] of [['Việc có lịch', 'Có lịch'], ['Công việc', 'Chưa có lịch'], ['Chi tiêu', 'Tiền điện'], ['Note', 'Ghi chép']]) {
    await empty.getByRole('button', { name: screen, exact: true }).click();
    if(screen==='Công việc') await expect(empty.locator('.record .title textarea')).toHaveValue(text);
    else await expect(empty.getByRole('region', {name:'Danh sách',exact:true}).getByText(text, { exact: true })).toBeVisible();
  }
  await context.close();
});

test('từ chối JSON hỏng trên 10 MB và vẫn khôi phục được tệp lich-ai cũ', async ({ page }) => {
  await page.goto('/sao-luu');
  const input = page.getByLabel('Chọn bản sao');
  await input.setInputFiles({
    name: 'qua-lon.json',
    mimeType: 'application/json',
    buffer: Buffer.alloc(10_000_001),
  });
  await expect(page.getByRole('alert')).toContainText('Không đọc được tệp JSON.');
  await expect(page.getByRole('button', { name: 'Thay thế toàn bộ' })).toHaveCount(0);

  await input.setInputFiles(
    fileURLToPath(new URL('./fixtures/lich-ai-1796054400000.json', import.meta.url)),
  );
  await expect(page.getByText('Ghi chú: 1')).toBeVisible();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Thay thế toàn bộ' }).click();
  await downloading;
  await expect(page.getByRole('status')).toContainText('Đã khôi phục');
  await page.getByRole('button', { name: 'Note', exact: true }).click();
  await expect(page.getByText('Ghi chú từ bản sao cũ', { exact: true })).toBeVisible();
});
