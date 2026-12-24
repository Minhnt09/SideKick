import { editorSubmit } from '../editor-selectors';
import { expect, test } from '@playwright/test';

test('Ngày được chọn có nền xanh chanh cả vào Chủ nhật tối', async ({page}) => {
  await page.emulateMedia({colorScheme:'dark'});
  await page.clock.setFixedTime(new Date('2026-11-29T12:00:00+07:00'));
  await page.goto('/');
  await expect(page.locator('.date-number.sunday')).toHaveCSS('color','rgb(28, 36, 19)');
  await expect(page.locator('.date-number.sunday')).toHaveCSS('background-color','rgb(201, 237, 99)');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--sunday-small-text').trim())).toBe('#FFAB90');
});

for (const colorScheme of ['light','dark'] as const) {
  test('nút thường trung tính, Hoàn tác nổi bật và điều hướng có hình thái ' + colorScheme, async ({page}) => {
    await page.emulateMedia({colorScheme});
    await page.goto('/');
    const surface = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--surface-background').trim());
    const undoBackground = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--undo-background').trim());
    const rgb = (hex: string) => 'rgb(' + (hex.slice(1).match(/../g) ?? []).map(channel => parseInt(channel,16)).join(', ') + ')';
    await expect(page.getByRole('button',{name:'+ Thêm việc'})).toHaveCSS('background-color',rgb(surface));
    const primaryButton = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--amber').trim());
    const selected = page.getByRole('button',{name:'Việc có lịch',exact:true});
    await expect(selected).toHaveAttribute('aria-pressed','true');
    await expect(selected).toHaveCSS('text-decoration-line','underline');
    await expect(selected).toHaveCSS('background-color',colorScheme === 'dark' ? 'rgb(55, 70, 39)' : 'rgb(231, 239, 219)');
    await page.getByRole('button',{name:'+ Thêm việc'}).click();
    await page.getByLabel('Tên',{exact:true}).fill('Phân cấp nút');
    await expect(page.locator(editorSubmit)).toHaveCSS('background-color',rgb(primaryButton));
    await page.locator(editorSubmit).click();
    await expect(page.getByRole('button',{name:'Hoàn tác',exact:true})).toHaveCSS('background-color',rgb(undoBackground));
  });
}

test('Thẻ đang mở dùng nền dịu và menu dùng màu chữ trên nền tối', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/note');
  await page.getByLabel('Tên', { exact: true }).fill('Kiểm tra màu');
  await page.getByRole('button', { name: 'Lưu ngay', exact: true }).click();
  const card = page.locator('.note-selected');
  await expect(card).toHaveCSS('background-color', 'rgb(55, 70, 39)');
  await expect(card.locator('.note-preview')).toHaveCSS('color', 'rgb(191, 197, 187)');
  await card.locator('summary').click();
  await expect(card.getByRole('button', { name: 'Sửa', exact: true })).toHaveCSS('color', 'rgb(245, 247, 241)');
});
