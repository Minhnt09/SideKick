import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function note(page: Page, title: string, body: string) {
  await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill(title);
  await page.getByLabel('Nội dung', { exact: true }).fill(body);
  await expect(page.locator('.note-saved')).toContainText('Đã lưu');
  await page.getByLabel('Tên', { exact: true }).press('Escape');
  await expect(page.locator('form.note-composer')).toHaveCount(0);
}
async function choose(page: Page, titles: string[]) {
  for (const title of titles) await page.getByRole('checkbox', { name: 'Chọn ghi chú ' + title, exact: true }).check();
}
async function confirmDelete(page: Page, count: number) {
  await page.getByRole('button', { name: `Xóa ${count} ghi chú`, exact: true }).click();
  await page.getByRole('dialog', { name: `Xóa ${count} ghi chú?` }).getByRole('button', { name: 'Xóa ghi chú', exact: true }).click();
}

test('danh sách bên trái, soạn bên phải, tìm không dấu và sắp xếp', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/note');
  await expect(page.getByLabel('Ngày đang chọn')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tuần trước', exact: true })).toHaveCount(0);
  const editor = (await page.locator('.note-editor').boundingBox())!;
  const list = (await page.locator('.notes-sidebar').boundingBox())!;
  expect(editor.x).toBeGreaterThan(list.x + list.width);
  expect(editor.width).toBeGreaterThan(list.width * 1.5);
  await note(page, 'Ý tưởng ứng dụng', 'Ghi lại ý tưởng học tiếng Anh');
  await note(page, 'Bảo hành', 'Thông tin máy tính và số hóa đơn');
  await page.getByLabel('Tìm ghi chú').fill('Y TUONG HOC');
  await expect(page.locator('.note-row strong')).toHaveText(['Ý tưởng ứng dụng']);
  await page.getByLabel('Tìm ghi chú').fill('khongtimthay');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy ghi chú' })).toBeVisible();
  await page.getByRole('button', { name: 'Xóa từ khóa' }).click();
  await page.locator('.note-search-tools summary').click();
  await page.getByLabel('Sắp xếp ghi chú').selectOption('title');
  await expect(page.locator('.note-row strong')).toHaveText(['Bảo hành', 'Ý tưởng ứng dụng']);
  await page.reload();
  await expect(page.locator('.note-row')).toHaveCount(2);
});

test('chọn xóa nhiều ghi chú, hủy xác nhận và hoàn tác cả nhóm; giữ bản nháp khác', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/note');
  await note(page, 'A', 'Ghi chú A');
  await note(page, 'B', 'Ghi chú B');
  await note(page, 'C', 'Ghi chú C');
  await page.locator('.note-open').filter({ hasText: 'Ghi chú C' }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('C đang viết');
  await choose(page, ['A', 'B']);
  await page.getByRole('button', { name: 'Xóa 2 ghi chú', exact: true }).click();
  await page.getByRole('dialog', { name: 'Xóa 2 ghi chú?' }).getByRole('button', { name: 'Hủy' }).click();
  await expect(page.locator('.note-row')).toHaveCount(3);
  await confirmDelete(page, 2);
  await expect(page.locator('.note-row')).toHaveCount(1);
  await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('C đang viết');
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.note-row')).toHaveCount(3);
  await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('C đang viết');
});

test('xóa ghi chú đang sửa hỏi giữ bản nháp; chọn tất cả chỉ áp dụng kết quả tìm kiếm', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/note');
  await note(page, 'Ý tưởng', 'Giữ lại');
  await note(page, 'Thông tin', 'Không xóa');
  await page.locator('.note-open').filter({ hasText: 'Ý tưởng' }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Chưa lưu');
  await page.getByLabel('Tìm ghi chú').fill('y tuong');
  await page.getByRole('checkbox', { name: 'Chọn tất cả' }).check();
  await confirmDelete(page, 1);
  const guard = page.getByRole('dialog', { name: 'Thay đổi chưa lưu' });
  await guard.getByRole('button', { name: 'Tiếp tục sửa', exact: true }).click();
  await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('Chưa lưu');
  await confirmDelete(page, 1);
  await guard.getByRole('button', { name: 'Bỏ thay đổi' }).click();
  await expect(page.locator('.note-row')).toHaveCount(0);
  await page.getByRole('button', { name: 'Xóa từ khóa' }).click();
  await expect(page.locator('.note-row strong')).toHaveText(['Thông tin']);
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.note-row')).toHaveCount(2);
});

test('lưu bản nháp trước khi xóa rồi hoàn tác khôi phục nội dung mới', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/note');
  await note(page, 'Ghi chú cần sửa', 'Nội dung cũ');
  await page.locator('.note-open').click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Nội dung mới cần giữ');
  await choose(page, ['Ghi chú cần sửa']);
  await confirmDelete(page, 1);
  await page.getByRole('dialog', { name: 'Thay đổi chưa lưu' }).getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.locator('.note-row')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.note-row')).toHaveCount(1);
  await page.locator('.note-open').click();
  await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('Nội dung mới cần giữ');
});

for (const width of [390, 1440]) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`ghi chú, bản nháp và trợ năng ${width}px ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto('/note');
      const emptyAudit = await new AxeBuilder({ page }).analyze();
      expect(emptyAudit.violations.filter(item => ['serious', 'critical'].includes(item.impact ?? ''))).toEqual([]);
      await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
      await page.getByLabel('Tên', { exact: true }).fill('Ý tưởng mới');
      await page.getByLabel('Nội dung', { exact: true }).fill('Nội dung đang viết');
      if (width < 1024) {
        await page.getByRole('button', {name:'Quay lại danh sách'}).click();
        await page.locator('.note-open').click();
      }
      await expect(page.getByRole('dialog', {name:'Thay đổi chưa lưu'})).toHaveCount(0);
      await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('Nội dung đang viết');
      const editAudit = await new AxeBuilder({ page }).analyze();
      expect(editAudit.violations.filter(item => ['serious', 'critical'].includes(item.impact ?? ''))).toEqual([]);
      await expect(page.locator('.note-saved')).toBeAttached();
      await page.getByLabel('Tên', { exact: true }).press('Escape');
      await expect(page.locator('.note-row strong')).toHaveText(['Ý tưởng mới']);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  }
}

test('tên và nội dung ghi chú tắt kiểm tra chính tả và không có viền khi nhập', async ({ page }) => {
  await page.goto('/note');
  await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
  for (const label of ['Tên', 'Nội dung']) {
    const field = page.getByLabel(label, { exact: true });
    await field.fill('Truyền video liên tục qua RTMP');
    await expect(field).toBeFocused();
    await expect(field).toHaveJSProperty('spellcheck', false);
    await expect(field).toHaveCSS('border-width', '0px');
    await expect(field).toHaveCSS('outline-style', 'none');
    await expect(field).toHaveCSS('outline-width', '0px');
    await expect(field).toHaveCSS('box-shadow', 'none');
  }
});

test('thẻ gọn một dòng, mở toàn văn và chuyển thẻ vẫn giữ nội dung đã sửa', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/note');
  const body = 'Dòng đầu tiên\n' + 'Nội dung dài '.repeat(700) + '\nDòng cuối cùng';
  await note(page, 'Bản dài', body);
  await note(page, 'Bản ngắn', 'Tóm tắt');
  const card = page.locator('.note-open').filter({ hasText: 'Bản dài' });
  await expect(card.locator('.note-preview')).toHaveCSS('white-space', 'nowrap');
  await expect(card.locator('.note-preview')).toHaveCSS('overflow', 'hidden');
  expect((await card.boundingBox())!.height).toBeLessThan(100);
  await card.click();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  const editor = page.getByLabel('Nội dung', { exact: true });
  await expect(editor).toHaveValue(body);
  await editor.fill(body + ' đã sửa');
  await page.locator('.note-open').filter({ hasText: 'Bản ngắn' }).click();
  await expect(editor).toHaveValue('Tóm tắt');
  await card.click();
  await expect(editor).toHaveValue(body + ' đã sửa');
});

test('ghi chú chỉ hiển thị nội dung và thao tác sau khi lưu', async ({ page }) => {
  await page.goto('/note');
  await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Buổi họp');
  await page.getByLabel('Nội dung', { exact: true }).fill('Tóm tắt');
  await expect(page.locator('.note-saved')).toHaveCSS('width', '1px');
  await expect(page.locator('.note-open')).toHaveText('Buổi họpTóm tắt');
  await expect(page.locator('.note-editor-footer')).toHaveCount(0);
  await expect(page.locator('.notice')).toHaveCount(0);
});

test('điện thoại trở về đúng thẻ sau khi đọc ghi chú', async ({ page }) => {
  await page.setViewportSize({width: 390, height: 600});
  await page.goto('/note');
  for (let i = 0; i < 8; i++) await note(page, 'Trang ' + i, 'Nội dung ' + i);
  const card = page.locator('.note-open').last();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await expect(page.locator('.notes-sidebar')).toBeHidden();
  await expect(page.locator('.note-body-field textarea')).toHaveAttribute('spellcheck', 'false');
  await page.getByRole('button', {name:'Quay lại danh sách'}).click();
  await expect(card).toBeFocused();
  await expect(card).toBeInViewport();
});

for (const width of [390, 1440]) {
  test('Thùng rác ghi chú, khôi phục và xóa hẳn ' + width, async ({page})=>{
    await page.setViewportSize({width,height:900});
    await page.goto('/note');
    await note(page,'Thứ hai','Nội dung thứ hai');
    await note(page,'Thứ ba','Nội dung thứ ba');
    const all=page.getByRole('checkbox',{name:'Chọn tất cả',exact:true});
    await all.check();
    const rect=(await all.boundingBox())!;
    const del=(await page.locator('.notes-selection-bar button').boundingBox())!;
    expect(Math.abs(rect.y+rect.height/2-del.y-del.height/2)).toBeLessThan(3);
    await confirmDelete(page,2);
    await expect(page.locator('.note-row')).toHaveCount(0);
    await page.reload();
    const bin=page.getByRole('dialog',{name:'Thùng rác ghi chú'});
    const open=page.getByRole('button',{name:'Thùng rác',exact:true});
    await open.click();
    await bin.getByText('Thứ hai',{exact:true}).click();
    await expect(bin.locator('article')).toContainText('Nội dung thứ hai');
    await expect(bin.locator('input,textarea')).toHaveCount(0);
    await bin.getByText('Khôi phục',{exact:true}).click();
    await expect(page.locator('.note-row')).toHaveCount(1);
    await bin.getByText('Thứ ba',{exact:true}).click();
    page.once('dialog',d=>d.accept());
    await bin.getByText('Xóa hẳn',{exact:true}).click();
    await expect(bin).toContainText('Thùng rác trống');
    await bin.getByLabel('Đóng thùng rác').click();
    await all.check();
    await confirmDelete(page,1);
    await expect(page.locator('.note-row')).toHaveCount(0);
    await open.click();
    page.once('dialog',d=>d.accept());
    await bin.getByText('Làm rỗng thùng rác').click();
    await expect(bin).toContainText('Thùng rác trống');
    await page.reload();
    await open.click();
    await expect(bin).toContainText('Thùng rác trống');
  });
}
