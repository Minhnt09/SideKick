import { expect, test } from '@playwright/test';

test('Chủ nhật tối dùng riêng màu số ngày lớn và token số nhỏ', async ({page}) => {
  await page.emulateMedia({colorScheme:'dark'});
  await page.clock.setFixedTime(new Date('2026-11-29T12:00:00+07:00'));
  await page.goto('/');
  await expect(page.locator('.date-number.sunday')).toHaveCSS('color','rgb(255, 107, 118)');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--sunday-small-text').trim())).toBe('#ff9aa1');
});

for (const colorScheme of ['light','dark'] as const) {
  test('nút thường trung tính, Hoàn tác nổi bật và điều hướng có hình thái ' + colorScheme, async ({page}) => {
    await page.emulateMedia({colorScheme});
    await page.goto('/');
    const surface = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--surface-background').trim());
    const undoBackground = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--undo-background').trim());
    const rgb = (hex: string) => 'rgb(' + (hex.slice(1).match(/../g) ?? []).map(channel => parseInt(channel,16)).join(', ') + ')';
    await expect(page.getByRole('button',{name:'+ Thêm việc'})).toHaveCSS('background-color',rgb(surface));
    const selected = page.getByRole('button',{name:'Việc có lịch',exact:true});
    await expect(selected).toHaveAttribute('aria-pressed','true');
    await expect(selected).toHaveCSS('text-decoration-line','underline');
    await expect(selected).toHaveCSS('border-bottom-width','3px');
    await page.getByRole('button',{name:'+ Thêm việc'}).click();
    await page.getByLabel('Tên',{exact:true}).fill('Phân cấp nút');
    await expect(page.getByRole('button',{name:/^(Lưu thay đổi|Lưu ngay)$/})).toHaveCSS('background-color',rgb(surface));
    await page.getByRole('button',{name:/^(Lưu thay đổi|Lưu ngay)$/}).click();
    await expect(page.getByRole('button',{name:'Hoàn tác',exact:true})).toHaveCSS('background-color',rgb(undoBackground));
  });
}
