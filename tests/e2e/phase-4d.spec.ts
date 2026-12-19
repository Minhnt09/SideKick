import { expect, test } from '@playwright/test';
for (const width of [1024, 1440])
  test(
    'cột nhập đúng vị trí, bảng chi tiêu, đầu cột và thêm nhanh/Hoàn tác ' + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.clock.setFixedTime(new Date('2026-11-30T12:00:00+07:00'));
      await page.goto('/');
      const tools = page.locator('.planner-tools');
      const sidebar = page.locator('app-unscheduled');
      const report = page.locator('app-expenses');
      await expect(tools).toBeVisible();

      const calendar = page.getByRole('region', { name: 'Lịch kế hoạch' });
      const left = await calendar.boundingBox(),
        right = await tools.boundingBox();
      expect(left && right && right.x >= left.x + left.width).toBeTruthy();
      await expect(tools.locator('.expense-entry-pane')).toHaveCount(0);
      await expect(report).toHaveCount(0);
      await page.goto('/chi-tieu?finance=classic');
      await expect(page.locator('[data-month-date="2026-11-30"]')).toHaveAttribute('aria-pressed', 'true');
      await expect(report).toContainText('11/2026');

      await expect(report.locator('.month-day')).toHaveCount(30);
      await expect(report.locator('.expense-month-weekdays span')).toHaveCount(7);
      const group = report.getByRole('region', { name: 'Tổng chi theo nhóm' });
      await expect(group.locator('tbody tr')).toHaveCount(7);
      await page.goto('/');
      await tools.locator('.daily-overview > summary').click();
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
test('breakpoint giữ tab, ngày/tháng và tất cả nháp khoản chi; lịch chi tiêu hiện trên bố cục rộng', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByLabel('Ngày đang chọn', { exact: true }).fill('01/12/2026');
  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  await expect(page.locator('.expense-month-navigation h3')).toHaveText('Tháng 12/2026');
  const range = await page.locator('.expense-month-navigation h3').textContent();
  await page.getByRole('button', { name: '+ Thêm khoản chi' }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Tiền học');
  await page.getByLabel('Số tiền VND').fill('120000');
  await page.getByLabel('Nhóm', { exact: true }).selectOption('other');
  await page.getByLabel('Ngày', { exact: true }).fill('02/12/2026');
  for (const width of [768, 1024, 390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('Tiền học');
    await expect(page.getByLabel('Số tiền VND')).toHaveValue('120.000');
    await expect(page.getByLabel('Ngày', { exact: true })).toHaveValue('02/12/2026');
    await expect(page.getByLabel('Nhóm', { exact: true })).toHaveValue('other');
    if (width >= 1024) {
      await expect(page.locator('[data-month-date="2026-12-01"]')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.expense-month-navigation h3')).toHaveText(range ?? '');
    } else await expect(page.locator('.details h3')).toContainText('01/12/2026');

    const nav = page.getByRole('navigation', {
      name: width >= 1024 ? 'Điều hướng chính' : 'Điều hướng nhanh',
    });
    await expect(nav.getByRole('button', { name: 'Chi tiêu', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.locator(width >= 1024 ? '.expense-month' : '.modes')).toBeVisible();
  }
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await page.locator('[data-month-date="2026-12-02"]').click();
  await expect(page.getByRole('region', { name: 'Danh sách', exact: true })).toContainText(
    'Tiền học',
  );
});
test('thêm việc từ lưới cùng bảng Chi tiêu ghi đúng bảng; danh sách ngày và xóa trong form khoản chi', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-11-30T12:00:00+07:00'));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.locator('.expense-report')).toHaveCount(0);
  const slot = page.getByRole('button', { name: 'Thêm việc 30/11/2026 lúc 07:00', exact: true });
  await slot.focus();
  await page.keyboard.press('Enter');
  await page.getByLabel('Tên', { exact: true }).fill('Lịch từ sidebar');
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await expect(page.locator('.calendar-task')).toContainText('Lịch từ sidebar');
  await expect(page.locator('.month-day.has-spending')).toHaveCount(0);
  await page.getByRole('button', { name: 'Xem danh sách việc' }).click();
  await expect(page.getByRole('region', { name: 'Việc trong ngày', exact: true })).toBeFocused();
  await expect(page.locator('.day-task-row')).toContainText('Lịch từ sidebar');
  await page.goto('/chi-tieu?finance=classic');
  await expect(page.locator('.month-day.has-spending')).toHaveCount(0);
  await page.getByRole('button', { name: '+ Thêm khoản chi' }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Chi thử');
  await page.getByLabel('Số tiền VND').fill('40000');
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await page
    .getByRole('region', { name: 'Danh sách', exact: true })
    .getByRole('button', { name: 'Sửa', exact: true })
    .click();
  await page.locator('form.form-panel').getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await expect(page.locator('.month-day.has-spending')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.month-day.has-spending')).toHaveCount(1);
});
test('Chưa xếp lịch giữ tab, ô thêm nhanh và nháp đầy đủ qua 1024, không tự tạo', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Công việc', exact: true }).click();
  await page.getByLabel('Tên việc mới').fill('Nháp thêm nhanh');
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Nháp form');
  await page.getByLabel('Mô tả', { exact: true }).fill('Chưa gửi');
  await page.getByLabel('Màu', { exact: true }).selectOption('green');
  const date = await page.getByLabel('Ngày đang chọn', { exact: true }).inputValue();
  const week = await page.locator('app-task-board .dates span').textContent();
  for (const width of [768, 1024, 390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Nháp form');
    await expect(page.getByLabel('Mô tả', { exact: true })).toHaveValue('Chưa gửi');
    await expect(page.getByLabel('Màu', { exact: true })).toHaveValue('green');
    await expect(page.getByLabel('Tên việc mới')).toHaveValue('Nháp thêm nhanh');
    await expect(page.getByLabel('Ngày đang chọn', { exact: true })).toHaveValue(date);
    await expect(page.locator('app-task-board .dates span')).toHaveText(week ?? '');
    const tabs = page.getByRole('navigation', {
      name: width >= 1024 ? 'Điều hướng chính' : 'Điều hướng nhanh',
    });
    await expect(tabs.getByRole('button', { name: 'Công việc', exact: true })).toHaveAttribute(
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
