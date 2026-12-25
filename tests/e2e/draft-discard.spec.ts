import { test, expect } from '@playwright/test';
for (const existing of [false, true]) {
  test(`Note autosaves before navigating and reloading, existing=${existing}`, async ({page}) => {
    await page.goto('/note');
    const title = page.getByLabel('Tên',{exact:true});
    if(existing) {
      await title.fill('Keep saved note');
      await expect(page.locator('.note-saved')).toBeAttached();
    }
    await title.fill('Latest edit');
    await page.getByRole('button',{name:'Việc có lịch',exact:true}).click();
    await expect(page.locator('app-calendar')).toBeVisible();
    await page.getByRole('button',{name:'Ghi chú',exact:true}).click();
    await expect(page.locator('.note-open strong')).toHaveText(['Latest edit']);
    await page.reload();
    await expect(page.locator('.note-open strong')).toHaveText(['Latest edit']);
  });
}
test('Failed autosave leaves the option to discard an unsaved note', async ({page})=>{
  await page.goto('/note');
  await page.evaluate(()=>{
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function(...args: Parameters<IDBObjectStore['put']>){
      if(this.name==='notes') throw Error('Save failed');
      return put.apply(this,args);
    };
  });
  await page.getByLabel('Tên',{exact:true}).fill('Discard this edit');
  await page.getByRole('button',{name:'Việc có lịch',exact:true}).click();
  await page.getByRole('button',{name:'Bỏ thay đổi',exact:true}).click();
  await expect(page.locator('app-calendar')).toBeVisible();
  await page.goto('/note');
  await expect(page.getByLabel('Tên',{exact:true})).toHaveValue('');
  await expect(page.locator('.note-row')).toHaveCount(0);
});
