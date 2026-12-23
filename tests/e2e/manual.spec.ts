import { editorSubmit } from '../editor-selectors';
import { expect, test } from '@playwright/test';

test('việc chưa lịch, xếp và bỏ lịch, hoàn thành', async ({ page, context }) => {
  await page.goto('/');
  const second = await context.newPage();
  await second.goto('/');
  await page.getByRole('button', { name: 'Công việc', exact: true }).click();
  await second.getByRole('button', { name: 'Công việc', exact: true }).click();
  await page.getByRole('button', { name: '+ Thêm việc' }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Gửi báo giá');
  await page.locator(editorSubmit).click();
  await expect(second.getByLabel('Tên công việc', {exact:true})).toHaveValue('Gửi báo giá');
  await page.getByRole('button', { name: 'Sửa', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Gửi báo giá mới');
  await page.locator(editorSubmit).click();
  await page.getByRole('button', { name: 'Xếp lịch', exact: true }).click();
  await page.getByLabel('Giờ bắt đầu').fill('23:30');
  await page.getByLabel('Giờ kết thúc').fill('24:00');
  await page.locator(editorSubmit).click();
  await page.getByRole('button', { name: 'Việc có lịch', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Danh sách', exact: true }).getByText('23:30–24:00')).toBeVisible();
  await page.locator('.task-overflow summary').click();
  await page.getByRole('button', { name: 'Bỏ xếp lịch', exact: true }).click();
  await page.getByRole('button', { name: 'Công việc', exact: true }).click();
  await page.getByRole('button', { name: 'Tích xong', exact: true }).click();
  await page.getByRole('region', { name: 'Danh sách', exact: true }).getByText('Đã xong', { exact: true }).click();
  await expect(page.locator('s')).toHaveText('Gửi báo giá mới');
});

test('sửa khoản chi và Note lưu sau reload, tìm không dấu, xóa hoàn tác', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-01T12:00:00+07:00'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  await page.getByRole('button', { name: '+ Thêm khoản chi', exact: true }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Ăn cơm');
  await page.getByLabel('Số tiền VND').fill('40000');
  await page.locator(editorSubmit).click();
  await page.getByRole('button', { name: 'Sửa', exact: true }).click();
  await page.getByLabel('Ngày', { exact: true }).fill('28/11/2026');
  await page.locator(editorSubmit).click();
  await page.getByRole('button', { name: 'Tháng trước', exact: true }).click();
  await page.locator('[data-month-date="2026-11-28"]').click();
  await expect(page.getByRole('region', { name: 'Danh sách', exact: true }).getByText('Ăn cơm', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await page.getByRole('button', { name: '+ Ghi chú' }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Họp nhóm');
  await page.getByLabel('Nội dung', { exact: true }).fill('Đọc báo cáo');
  await page.locator(editorSubmit).click();
  await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
  await page.getByRole('button', {name: 'Quay lại danh sách'}).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Danh sách', exact: true }).getByText('Đọc báo cáo', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await page.getByLabel('Tìm ghi chú').fill('doc bao');
  await expect(page.getByRole('region', { name: 'Danh sách', exact: true }).getByText('Họp nhóm', { exact: true })).toBeVisible();
  await page.locator('.note-open').click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Đọc báo cáo đã cập nhật');
  await page.locator(editorSubmit).click();
  await expect(page.getByRole('region', { name: 'Danh sách', exact: true }).getByText('Đọc báo cáo đã cập nhật', { exact: true })).toBeVisible();
  await page.getByRole('button', {name: 'Quay lại danh sách'}).click();
  await page.locator('.note-menu summary').click();
  await page.getByRole('button', { name: 'Xóa', exact: true }).click();
  await page.getByRole('button', { name: 'Xóa ghi chú', exact: true }).click();
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Danh sách', exact: true }).getByText('Họp nhóm', { exact: true })).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test('thông báo lỗi bền và thành công tự tắt ' + colorScheme, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    await page.clock.install();
    await page.getByRole('button', { name: '+ Thêm việc' }).click();
    await page.getByLabel('Tên', { exact: true }).fill('Họp nhóm');
    await page.getByLabel('Giờ kết thúc').fill('08:00');
    await page.locator(editorSubmit).click();
    const error = page.getByRole('alert');
    await expect(error).toContainText('Lỗi:');
    await expect(error).toHaveCSS('border-top-width', '2px');
    await page.clock.runFor(6000);
    await expect(error).toBeVisible();
    await page.getByLabel('Giờ kết thúc').fill('10:00');
    await page.locator(editorSubmit).click();
    await expect(page.getByRole('status')).toContainText('✓');
    await expect(page.getByRole('button', { name: 'Hoàn tác' })).toBeVisible();
    await page.clock.runFor(5000);
    await expect(page.getByRole('status')).toHaveCount(0);
  });
}

test('đổi kích thước giữ bản nháp và chặn Hoàn tác xung đột giữa hai tab', async ({ context, page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '+ Thêm việc' }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Bản nháp');
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp');
  await page.locator(editorSubmit).click();
  const second = await context.newPage();
  await second.goto('/');
  await second.getByRole('button', { name: 'Sửa', exact: true }).click();
  await second.getByLabel('Tên', { exact: true }).fill('Tab thứ hai');
  await second.locator(editorSubmit).click();
  await expect(page.getByRole('region', { name: 'Danh sách', exact: true }).getByText('Tab thứ hai', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hoàn tác', exact: true })).toBeDisabled();
});

test('Hoàn tác sau tạo sửa tích bỏ lịch và xóa', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', {name:'+ Thêm việc'}).click();
  await page.getByLabel('Tên',{exact:true}).fill('Kiểm tra Hoàn tác');
  await page.locator(editorSubmit).click();
  await expect(page.getByRole('button',{name:'Hoàn tác',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Sửa',exact:true}).click();
  await page.getByLabel('Tên',{exact:true}).fill('Tên mới');
  await page.locator(editorSubmit).click();
  await page.getByRole('button',{name:'Hoàn tác',exact:true}).click();
  await expect(page.getByRole('region', { name: 'Danh sách', exact: true }).getByText('Kiểm tra Hoàn tác',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Tích xong',exact:true}).click();
  await page.getByRole('button',{name:'Hoàn tác',exact:true}).click();
  await expect(page.getByRole('button',{name:'Tích xong',exact:true})).toBeVisible();
  await page.locator('.task-overflow summary').click();
  await page.getByRole('button',{name:'Bỏ xếp lịch',exact:true}).click();
  await page.getByRole('button',{name:'Hoàn tác',exact:true}).click();
  await expect(page.getByRole('region', { name: 'Danh sách', exact: true }).getByText('Kiểm tra Hoàn tác',{exact:true})).toBeVisible();
  await page.locator('.task-overflow summary').click();
  await page.getByRole('button',{name:'Xóa',exact:true}).click();
  await page.getByRole('button',{name:'Hoàn tác',exact:true}).click();
  await expect(page.getByRole('region', { name: 'Danh sách', exact: true }).getByText('Kiểm tra Hoàn tác',{exact:true})).toBeVisible();
});
test('khoản chi và Note có Hoàn tác sau mỗi lần ghi', async ({ page }) => {
  await page.goto('/');
  for (const screen of ['Chi tiêu', 'Ghi chú']) {
    await page.getByRole('button', {name:screen,exact:true}).click();
    await page.getByRole('button', {name:screen === 'Ghi chú' ? '+ Ghi chú' : '+ Thêm khoản chi',exact:true}).click();
    await page.getByLabel(screen === 'Ghi chú' ? 'Tên' : 'Nội dung',{exact:true}).fill('Mục kiểm tra');
    if (screen === 'Chi tiêu') await page.getByLabel('Số tiền VND').fill('50000');
    await page.locator(editorSubmit).click();
    await expect(page.getByRole('button',{name:'Hoàn tác',exact:true})).toBeEnabled();
    if (screen === 'Ghi chú') await page.locator('.note-menu summary').click();
    await page.getByRole('button',{name:'Sửa',exact:true}).click();
    await page.getByLabel(screen === 'Ghi chú' ? 'Tên' : 'Nội dung',{exact:true}).fill('Mục đã sửa');
    await page.locator(editorSubmit).click();
    await page.getByRole('button',{name:'Hoàn tác',exact:true}).click();
    await expect(page.getByRole('region', { name: 'Danh sách', exact: true }).getByText('Mục kiểm tra',{exact:true})).toBeVisible();
    if (screen === 'Ghi chú') await page.locator('.note-menu summary').click();
    await page.getByRole('button',{name:'Xóa',exact:true}).click();
    if (screen === 'Ghi chú') await page.getByRole('button', { name: 'Xóa ghi chú', exact: true }).click();
    await page.getByRole('button',{name:'Hoàn tác',exact:true}).click();
    await expect(page.getByRole('region', { name: 'Danh sách', exact: true }).getByText('Mục kiểm tra',{exact:true})).toBeVisible();
  }
});

test('ngày nhập dd/MM/yyyy có bộ chọn và từ chối ngày sai', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('input[type=date]')).toHaveCount(0);
  await page.getByLabel('Ngày đang chọn', { exact: true }).fill('31/02/2026');
  await expect(page.getByRole('alert')).toContainText('Ngày không tồn tại');
  await page.getByLabel('Ngày đang chọn', { exact: true }).fill('28/11/2026');
  await page.getByRole('button', { name: 'Chọn ngày, mở bộ chọn lịch', exact:true }).click();
  await expect(page.getByRole('group', {name:'Bộ chọn Ngày đang chọn'})).toBeVisible();
});
test('bộ chọn ngày cập nhật form và lưu ngày đúng', async ({page}) => {
  await page.goto('/');
  await page.getByRole('button',{name:'+ Thêm việc'}).click();
  await page.getByLabel('Tên',{exact:true}).fill('Ngày chọn từ lịch');
  await page.getByLabel('Ngày',{exact:true}).fill('31/02/2026');
  await page.locator(editorSubmit).click();
  await expect(page.locator('form.form-panel')).toBeVisible();
  const form = page.locator('form.form-panel');
  await form.getByRole('button',{name:'Chọn ngày, mở bộ chọn lịch'}).click();
  const picker=form.getByRole('group',{name:'Bộ chọn Ngày',exact:true});
  await picker.getByRole('button',{name:/^15\/\d{2}\/\d{4}$/}).click();
  await expect(form.getByLabel('Ngày',{exact:true})).toHaveValue(/15\/\d{2}\/\d{4}/);
  await page.locator(editorSubmit).click();
  await expect(form).toHaveCount(0);
});
