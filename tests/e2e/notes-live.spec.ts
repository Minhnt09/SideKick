import { expect, test } from '@playwright/test';

for (const width of [390, 1440]) {
  test(`thẻ xem trước cập nhật ngay khi nhập, Enter và tự lưu không trùng ở ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1100 });
    await page.goto('/note');
    if (width < 1024) await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
    const editor = page.locator('.note-editor');
    const list = page.locator('.notes-sidebar');
    await expect(editor.getByLabel('Tên', { exact: true })).toBeVisible();
    if (width < 1024) await expect(list).toBeHidden();
    else await expect(list.getByLabel('Tìm ghi chú')).toBeVisible();
    await editor.getByLabel('Tên', { exact: true }).fill('Ghi chú trực tiếp');
    await editor.getByLabel('Nội dung', { exact: true }).fill('Dòng đầu tiên');
    await expect(list.locator('.note-row')).toHaveCount(1);
    await expect(list.locator('.note-preview')).toHaveText('Dòng đầu tiên');
    await editor.getByLabel('Nội dung', { exact: true }).press('End');
    await editor.getByLabel('Nội dung', { exact: true }).press('Enter');
    await editor.getByLabel('Nội dung', { exact: true }).pressSequentially('Dòng tiếp theo');
    await expect(list.locator('.note-preview')).toHaveText('Dòng đầu tiên\nDòng tiếp theo');
    await expect(editor.locator('.note-saved')).toContainText('Đã lưu');
    await expect(editor.getByLabel('Nội dung', { exact: true })).toHaveValue('Dòng đầu tiên\nDòng tiếp theo');
    await editor.getByLabel('Tên', { exact: true }).press('Enter');
    await expect(list.locator('.note-row')).toHaveCount(1);
    await page.reload();
    await expect(list.locator('.note-preview')).toHaveText('Dòng đầu tiên\nDòng tiếp theo');
    await expect(list.locator('.note-row')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('nhập nội dung không cần tiêu đề, thêm mới lưu ghi chú trước và chỉnh sửa không tạo bản sao', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/note');
  await page.getByLabel('Nội dung', { exact: true }).fill('Ý tưởng vừa nghĩ ra\nChi tiết ý tưởng');
  await expect(page.locator('.note-row strong')).toHaveText('Ý tưởng vừa nghĩ ra');
  await page.getByRole('button', { name: '+ Ghi chú' }).click();
  await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('');
  await expect(page.locator('.note-row')).toHaveCount(1);
  await page.getByLabel('Tên', { exact: true }).fill('Ghi chú thứ hai');
  await page.getByLabel('Tên', { exact: true }).press('Enter');
  await expect(page.locator('.note-saved')).toContainText('Đã lưu');
  await expect(page.locator('.note-row')).toHaveCount(2);
  await page.locator('.note-open').filter({ hasText: 'Ý tưởng vừa nghĩ ra' }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Ý tưởng đã bổ sung');
  await expect(page.locator('.note-saved')).toContainText('Đã lưu');
  await expect(page.locator('.note-row')).toHaveCount(2);
  await page.reload();
  await expect(page.locator('.note-row')).toHaveCount(2);
  await expect(page.locator('.notes-sidebar')).toContainText('Ý tưởng đã bổ sung');
});

test('lỗi ghi giữ nội dung xem ngay; thử lại lưu đúng một ghi chú', async ({ page }) => {
  await page.goto('/note');
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    let failed = false;
    IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore['put']>) {
      if (this.name === 'notes' && !failed) { failed = true; throw new Error('Lỗi lưu thử nghiệm'); }
      return put.apply(this, args);
    };
  });
  await page.getByLabel('Tên', { exact: true }).fill('Giữ bản nháp khi lỗi');
  await page.getByLabel('Nội dung', { exact: true }).fill('Nội dung phải còn nguyên');
  await expect(page.getByRole('alert')).toContainText('Lỗi lưu thử nghiệm');
  await expect(page.locator('.notes-sidebar .note-preview')).toHaveText('Nội dung phải còn nguyên');
  await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('Nội dung phải còn nguyên');
  await page.getByRole('button', {name:'Thử lại',exact:true}).click();
  await expect(page.locator('.note-saved')).toContainText('Đã lưu');
  await page.reload();
  await expect(page.locator('.note-row')).toHaveCount(1);
  await expect(page.locator('.note-preview')).toHaveText('Nội dung phải còn nguyên');
});

for (const width of [390, 1440]) {
  test('Bảng, chia cột, tải và dán ảnh trong ghi chú ' + width, async ({page})=>{
    await page.setViewportSize({width,height:900});
    await page.goto('/note');
    await page.getByRole('button',{name:'+ Ghi chú',exact:true}).click();
    const field=(name:string)=>page.getByLabel(name,{exact:true});
    await field('Tên').fill('Thực đơn');
    await field('Nội dung').fill('ĐầuCuối');
    await field('Nội dung').evaluate((el:HTMLTextAreaElement)=>el.setSelectionRange(3,3));
    await field('Chèn bảng').click();
    await expect(field('Nội dung')).toHaveValue('Đầu');
    await expect(field('Đoạn văn 2')).toHaveValue('Cuối');
    await field('Hàng 1, cột 1').fill('Bữa sáng');
    await field('Thêm hàng').click();
    await field('Hàng 3, cột 1').fill('Bữa tối');
    await field('Thêm cột').click();
    await field('Hàng 1, cột 3').fill('Chi phí');
    await page.getByText('Chia cột',{exact:true}).click();
    await field('Cột 1').fill('Món chính');
    await field('Cột 2').fill('Tráng miệng');
    const data=await page.evaluate(()=>{
      const canvas=document.createElement('canvas');
      canvas.getContext('2d')!.fillRect(10,10,40,40);
      return canvas.toDataURL().split(',')[1];
    });
    await page.locator('app-note-editor input[type=file]').setInputFiles({name:'hinh.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
    const images=page.locator('.note-block img');
    await expect(images).toHaveCount(1);
    await field('Đoạn văn 4').evaluate((el,data)=>{
      const clipboardData = new DataTransfer();
      clipboardData.items.add(new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],'test.png',{type:'image/png'}));
      const ev=new Event('paste',{bubbles:true,cancelable:true});
      Object.defineProperty(ev,'clipboardData',{value:clipboardData});
      el.dispatchEvent(ev);
    },data);
    await expect(images).toHaveCount(2);
    await expect(page.locator('.note-saved')).toContainText('Đã lưu');
    await page.reload();
    await page.locator('.note-open').filter({hasText:'Thực đơn'}).click();
    await expect(field('Cột 2')).toHaveValue('Tráng miệng');
    await expect(field('Hàng 3, cột 1')).toHaveValue('Bữa tối');
    await expect(field('Đoạn văn 5')).toHaveValue('Cuối');
    await expect(images).toHaveCount(2);
    await expect.poll(()=>images.first().evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(300);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await expect(page.locator('.note-preview')).not.toContainText('base64');
    await images.first().click();
    const viewer=page.getByRole('dialog',{name:'Xem ảnh',exact:true});
    await expect(viewer).toBeVisible();
    await viewer.getByLabel('Phóng to ảnh').click();
    await expect(viewer.getByLabel('Thu nhỏ ảnh')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    const grip=page.getByRole('slider',{name:'Độ rộng ảnh'}).first();
    await grip.scrollIntoViewIfNeeded();
    const box=(await grip.boundingBox())!;
    await page.mouse.move(box.x+12,box.y+box.height/2);
    await page.mouse.down();
    await page.mouse.move(box.x-45,box.y+box.height/2,{steps:4});
    await page.mouse.up();
    const size=Number(await grip.getAttribute('aria-valuenow'));
    expect(size).toBeLessThan(75);
    await expect.poll(()=>page.evaluate(()=>localStorage.getItem('sidekick-draft-local'))).toBeNull();
    await expect(page.locator('.note-saved')).toBeAttached();
    await page.reload();
    await page.locator('.note-open').first().click();
    await expect(grip).toHaveAttribute('aria-valuenow',String(size));
    await field('Xóa ảnh').first().click();
    await expect(images).toHaveCount(1);
    await expect(page.locator('.note-row')).toHaveCount(1);
    page.on('dialog',dialog=>dialog.accept());
    await field('Xóa bảng').click();
    await expect(field('Cột 1')).toHaveValue('Món chính');
  });
}

test('Gõ liên tục vẫn lưu định kỳ mà không làm mất tiêu điểm', async ({ page }) => {
  await page.goto('/note');
  const body = page.getByLabel('Nội dung', {exact: true});
  await body.waitFor();
  const now = Date.now();
  await page.clock.install({time: new Date(now)});
  await page.clock.pauseAt(new Date(now + 2000));
  for (let n = 1; n <= 6; n++) {
    await body.fill('Nội dung ' + n);
    await page.clock.runFor(500);
  }
  await page.clock.runFor(80);
  // The periodic save starts before the 650 ms idle delay has elapsed.
  expect(await page.getByLabel('Tên', {exact: true}).inputValue()).toBe('Nội dung 6');
  await page.clock.resume();
  await expect(page.locator('.note-saved')).toBeAttached();
  await expect(body).toBeFocused();
  await page.reload();
  await expect(page.locator('.note-preview')).toHaveText('Nội dung 6');
});
