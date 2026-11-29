import {expect,test} from '@playwright/test';
test('768 là một ngày và 1024 là bảy ngày, giữ form',async({page})=>{
 await page.setViewportSize({width:768,height:1024});await page.goto('/');
 await expect(page.locator('.calendar-lane:visible')).toHaveCount(1);
 await page.getByRole('button',{name:'+ Thêm việc'}).click();
 await page.getByLabel('Tên',{exact:true}).fill('Giữ bản nháp');
 await page.setViewportSize({width:1024,height:768});
 await expect(page.locator('.calendar-lane:visible')).toHaveCount(7);
 await expect(page.getByLabel('Tên',{exact:true})).toHaveValue('Giữ bản nháp');
});
