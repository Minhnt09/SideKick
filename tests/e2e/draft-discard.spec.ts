import { test, expect } from '@playwright/test';
for (const existing of [false, true]) {
 test(`discard Note survives navigation and reload; existing=${existing}`, async ({page}) => {
  await page.goto('/note');
  await page.clock.install();
  if(existing) {
   await page.getByLabel('Tên',{exact:true}).fill('Keep saved note');
   await page.getByRole('button',{name:'Lưu ngay',exact:true}).click();
   await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
  }
  await page.getByLabel('Tên',{exact:true}).fill('Discard this edit');
  await page.getByRole('button',{name:'Việc có lịch',exact:true}).click();
  await page.getByRole('button',{name:'Bỏ thay đổi',exact:true}).click();
  await page.getByRole('button',{name:'Ghi chú',exact:true}).click();
  await page.clock.runFor(1500);
  await expect(page.getByLabel('Tên',{exact:true})).toHaveValue('');
  await expect(page.locator('.notes-sidebar')).not.toContainText('Discard this edit');
  await page.reload();
  await expect(page.locator('.note-row')).toHaveCount(existing ? 1 : 0);
  if(existing) await expect(page.locator('.notes-sidebar')).toContainText('Keep saved note');
  await expect(page.locator('.notes-sidebar')).not.toContainText('Discard this edit');
 });
}
