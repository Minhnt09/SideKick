import { expect, test } from '@playwright/test';
for (const width of [1024, 1440])
  test(
    'sidebar đúng vị trí, hai tab, đầu cột và thêm nhanh/Hoàn tác ' + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.clock.setFixedTime(new Date('2026-11-30T12:00:00+07:00'));
      await page.goto('/');
      const sidebar = page.getByRole('region', { name: 'Vùng phụ lịch' });
      await expect(sidebar).toBeVisible();
      const calendar = page.getByRole('region', { name: 'Lịch kế hoạch' });
      const left = await calendar.boundingBox(),
        right = await sidebar.boundingBox();
      expect(left && right && right.x >= left.x + left.width).toBeTruthy();
      await expect(sidebar.getByText('Ngày chọn 30/11/2026', { exact: true })).toBeVisible();
      await expect(sidebar.getByText('Tháng 11/2026', { exact: true })).toBeVisible();
      await expect(sidebar.locator('.expense-day')).toHaveCount(7);
      await expect(sidebar.locator('.expense-day .muted')).toHaveCount(7);
      const group = sidebar.getByRole('region', { name: 'Tổng chi theo nhóm' });
      await expect(group.locator('tbody tr')).toHaveCount(7);
      await sidebar.getByRole('button', { name: 'Chưa xếp lịch', exact: true }).click();
      await page.getByLabel('Tên việc mới').fill('Gửi báo giá');
      await page.getByRole('button', { name: 'Thêm việc', exact: true }).click();
      await expect(page.getByLabel('Tên việc mới')).toHaveValue('');
      await expect(page.getByRole('button', { name: 'Hoàn tác', exact: true })).toBeEnabled();
      await sidebar.getByRole('button', { name: 'Tích xong', exact: true }).click();
      const done = sidebar
        .locator('details')
        .filter({ has: page.locator('summary').filter({ hasText: 'Đã xong' }) });
      await expect(done).not.toHaveAttribute('open', '');
      await done.locator('summary').click();
      await expect(done.locator('s')).toHaveText('Gửi báo giá');
      await done.getByRole('button', { name: 'Bỏ tích', exact: true }).click();
      await sidebar.getByRole('button', { name: 'Xếp lịch', exact: true }).click();
      await page.getByLabel('Giờ bắt đầu').fill('07:00');
      await page.getByLabel('Giờ kết thúc').fill('08:00');
      await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
      await expect(page.locator('form.form-panel')).toHaveCount(0);
      await expect(calendar.locator('.calendar-task')).toContainText('Gửi báo giá');
      await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
      await expect(calendar.locator('.calendar-task')).toHaveCount(0);
      await expect(sidebar.getByRole('button', { name: 'Xếp lịch', exact: true })).toBeVisible();
    },
  );
test('breakpoint giữ tab, ngày/tuần và tất cả nháp khoản chi; lịch luôn hiện trên bố cục rộng', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  await page.getByLabel('Ngày đang chọn', { exact: true }).fill('01/12/2026');
  const range = await page.getByLabel('Tuần đang xem').textContent();
  await page.getByRole('button', { name: '+ Thêm khoản chi' }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Tiền học');
  await page.getByLabel('Số tiền VND').fill('120000');
  await page.getByLabel('Nhóm', { exact: true }).selectOption('other');
  await page.getByLabel('Ngày', { exact: true }).fill('02/12/2026');
  for (const width of [768, 1024, 390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('Tiền học');
    await expect(page.getByLabel('Số tiền VND')).toHaveValue('120000');
    await expect(page.getByLabel('Ngày', { exact: true })).toHaveValue('02/12/2026');
    await expect(page.getByLabel('Nhóm', { exact: true })).toHaveValue('other');
    await expect(page.getByLabel('Ngày đang chọn', { exact: true })).toHaveValue('01/12/2026');
    await expect(page.getByLabel('Tuần đang xem')).toHaveText(range ?? '');
    const nav = page.getByRole('navigation', {
      name: width >= 1024 ? 'Tab vùng phụ' : 'Điều hướng nhanh',
    });
    await expect(nav.getByRole('button', { name: 'Chi tiêu', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.locator('.calendar')).toHaveCount(width >= 1024 ? 1 : 0);
  }
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await page.getByLabel('Ngày đang chọn', { exact: true }).fill('02/12/2026');
  await expect(page.getByRole('region', { name: 'Danh sách', exact: true })).toContainText(
    'Tiền học',
  );
});
test('thêm việc từ lưới khi đang ở Chi tiêu ghi đúng bảng; danh sách ngày và xóa trong form khoản chi', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-11-30T12:00:00+07:00'));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  const slot = page.getByRole('button', { name: 'Thêm việc 30/11/2026 lúc 07:00', exact: true });
  await slot.focus();
  await page.keyboard.press('Enter');
  await page.getByLabel('Tên', { exact: true }).fill('Lịch từ sidebar');
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await expect(page.locator('.calendar-task')).toContainText('Lịch từ sidebar');
  await expect(page.locator('.expense-card')).toHaveCount(0);
  await page.getByRole('button', { name: 'Xem danh sách việc' }).click();
  await expect(page.getByRole('region', { name: 'Việc trong ngày', exact: true })).toBeFocused();
  await expect(page.locator('.day-task-row')).toContainText('Lịch từ sidebar');
  await page.getByRole('button', { name: '+ Thêm khoản chi' }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Chi thử');
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await page
    .getByRole('region', { name: 'Danh sách', exact: true })
    .getByRole('button', { name: 'Sửa', exact: true })
    .click();
  await page.locator('form.form-panel').getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await expect(page.locator('.expense-card')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.expense-card')).toHaveCount(1);
});
test('Chưa xếp lịch giữ tab, ô thêm nhanh và nháp đầy đủ qua 1024, không tự tạo', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Chưa xếp lịch', exact: true }).click();
  await page.getByLabel('Tên việc mới').fill('Nháp thêm nhanh');
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Nháp form');
  await page.getByLabel('Mô tả', { exact: true }).fill('Chưa gửi');
  await page.getByLabel('Màu', { exact: true }).selectOption('green');
  const date = await page.getByLabel('Ngày đang chọn', { exact: true }).inputValue();
  const week = await page.getByLabel('Tuần đang xem').textContent();
  for (const width of [768, 1024, 390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Nháp form');
    await expect(page.getByLabel('Mô tả', { exact: true })).toHaveValue('Chưa gửi');
    await expect(page.getByLabel('Màu', { exact: true })).toHaveValue('green');
    await expect(page.getByLabel('Tên việc mới')).toHaveValue('Nháp thêm nhanh');
    await expect(page.getByLabel('Ngày đang chọn', { exact: true })).toHaveValue(date);
    await expect(page.getByLabel('Tuần đang xem')).toHaveText(week ?? '');
    const tabs = page.getByRole('navigation', {
      name: width >= 1024 ? 'Tab vùng phụ' : 'Điều hướng nhanh',
    });
    await expect(tabs.getByRole('button', { name: 'Chưa xếp lịch', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(
      page.getByRole('region', { name: 'Danh sách', exact: true }).locator('.record'),
    ).toHaveCount(0);
  }
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await expect(page.getByLabel('Tên việc mới')).toHaveValue('Nháp thêm nhanh');
  await expect(
    page.getByRole('region', { name: 'Danh sách', exact: true }).locator('.record'),
  ).toHaveCount(1);
});
