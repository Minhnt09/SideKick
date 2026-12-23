import { expect, test } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-27T16:00:00+07:00'));
  await page.goto('/');
});
test('câu rõ lưu ngay, có ngày giờ và Hoàn tác; Note ẩn nhập nhanh', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await input.fill('7h30 mai đi học');
  await input.press('Enter');
  await expect(page.locator('.notice').getByRole('status')).toContainText('28/11/2026');
  await expect(page.locator('.notice').getByRole('status')).toContainText('07:30–08:30');
  await page.getByLabel('Ngày đang chọn').fill('28/11/2026');
  await expect(page.locator('.task-time')).toHaveText('07:30–08:30');
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.calendar-task')).toHaveCount(0);
  await input.fill('Bản nháp câu');
  await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await expect(input).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Nhập nhanh', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Việc có lịch', exact: true }).click();
  await expect(input).toHaveValue('Bản nháp câu');
});
test('hỏi ý định bằng nút, hỏi giờ giữ câu và chưa ghi; gợi ý chỉ điền', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await input.fill('7h ăn sáng hết 40k');
  await input.press('Enter');
  const panel = page.getByRole('region', { name: 'Thanh Nhập nhanh' });
  await expect(page.locator('.calendar-task')).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Thêm việc', exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Thêm việc', exact: true }).click();
  await expect(page.locator('.task-time')).toHaveText('07:00–08:00');
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.calendar-task')).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Thực hiện', exact: true })).toBeEnabled();
  await input.fill('sáng 11h họp đến 1h');
  await input.press('Enter');
  await expect(input).toHaveValue('sáng 11h họp đến 1h');
  await expect(panel).toContainText('Giờ kết thúc');
  await expect(page.locator('.calendar-task')).toHaveCount(0);
  await input.fill('sáng 11h họp đến 12h');
  await input.press('Enter');
  await expect(page.locator('.task-time')).toHaveText('11:00–12:00');
  await input.fill('abracadabra');
  await input.press('Enter');
  await expect(panel.getByRole('alert')).toContainText('Lỗi:');
  await panel.getByRole('button', { name: 'Thêm việc gửi báo giá', exact: true }).click();
  await expect(input).toHaveValue('Thêm việc gửi báo giá');
  await expect(page.locator('.notice').getByRole('status')).toContainText('Đã thêm việc “họp”');
});
test('nhiều khoản lỗi không lưu phần đầu, sửa rồi lưu và một Hoàn tác đảo cả nhóm', async ({
  page,
}) => {
  const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await input.fill('ăn cơm 40k, uống nước');
  await input.press('Enter');
  await expect(input).toHaveValue('ăn cơm 40k, uống nước');
  await expect(page.getByRole('button', { name: 'Hoàn tác', exact: true })).toHaveCount(0);
  await input.fill('ăn cơm 40k, uống nước 50k');
  await input.press('Enter');
  await expect(page.locator('.notice')).toContainText('Đã ghi chi tiêu 2 khoản');
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.notice')).toContainText('Đã hoàn tác.');
  await expect(page.getByRole('button', { name: 'Thực hiện', exact: true })).toBeEnabled();
  await input.fill('7h ăn sáng hết 40k');
  await input.press('Enter');
  await page
    .getByRole('region', { name: 'Thanh Nhập nhanh' })
    .getByRole('button', { name: 'Ghi chi tiêu', exact: true })
    .click();
  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  await expect(page.locator('app-expenses')).not.toContainText(/ăn cơm|uống nước/);
  await expect(page.locator('app-expenses')).toContainText(
    'ăn sáng',
  );
  await expect(page.locator('app-expenses')).toContainText(
    '40.000',
  );
});
test('trùng tên chọn đúng việc; bàn phím mobile và nháp qua mốc 1024', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  for (let i = 0; i < 2; i++) {
    await input.fill('Thêm việc họp nhóm');
    await input.press('Enter');
    await expect(input).toHaveValue('');
  }
  await input.fill('Đánh dấu xong họp nhóm');
  await input.press('Enter');
  const choices = page.locator('.quick-task-choice');
  await expect(choices).toHaveCount(2);
  await expect(choices.first()).toContainText('Chưa xếp lịch');
  await choices.last().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.notice').getByRole('status')).toContainText('Đã đánh dấu xong');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Nhập nhanh', exact: true }).click();
  await expect(input).toBeFocused();
  await input.fill('Câu đang sửa');
  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(input).toHaveValue('Câu đang sửa');
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(page.locator('.planner-tools')).toHaveCount(0);
  // Resize may preserve the open panel; either state must retain the draft.
  const toggle = page.getByRole('button', { name: 'Nhập nhanh', exact: true });
  if (await toggle.isVisible()) await toggle.click();
  await expect(input).toBeVisible();
  await expect(input).toHaveValue('Câu đang sửa');
  await expect(page.getByRole('navigation', { name: 'Điều hướng nhanh' })).toBeVisible();
});

test('lưu lỗi giữ nguyên câu và chưa ghi, sửa hạ tầng rồi thực hiện lại', async ({ page }) => {
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    let failed = false;
    IDBObjectStore.prototype.put = function (
      value: unknown,
      key?: IDBValidKey,
    ): IDBRequest<IDBValidKey> {
      if (!failed) {
        failed = true;
        IDBObjectStore.prototype.put = original;
        throw new DOMException(
          'Hết dung lượng. Giải phóng dung lượng rồi thử lại.',
          'QuotaExceededError',
        );
      }
      return original.call(this, value, key);
    };
  });
  const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await input.fill('Thêm việc thử lưu');
  await input.press('Enter');
  const panel = page.getByRole('region', { name: 'Thanh Nhập nhanh' });
  await expect(panel.getByRole('alert')).toContainText('Lỗi:');
  await expect(input).toHaveValue('Thêm việc thử lưu');
  await page.locator('.daily-overview > summary').filter({hasText:'Danh sách công việc'}).click();
  await page.locator('app-unscheduled').scrollIntoViewIfNeeded();
  await expect(page.getByLabel('Tên việc mới')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Danh sách chưa xếp lịch', exact: true }).locator('.record'),
  ).toHaveCount(0);
  await input.press('Enter');
  await expect(input).toHaveValue('');
  await expect(page.getByRole('region', { name: 'Danh sách chưa xếp lịch', exact: true })).toContainText(
    'thử lưu',
  );
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'Danh sách chưa xếp lịch', exact: true }).locator('.record'),
  ).toHaveCount(0);
});

test('cả tuần đi làm trừ cuối tuần tạo năm việc và Hoàn tác cả nhóm', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await input.fill('thêm cho tôi cả tuần đi làm từ 8h sáng đến 5h chiều  trừ thứ 7 và chủ nhật');
  await input.press('Enter');
  await expect(page.locator('.notice').getByRole('status')).toContainText('Đã thêm 5 việc');
  await expect(input).toHaveValue('');
  await expect(page.locator('.calendar-task')).toHaveCount(5);
  for (const day of ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27']) {
    const task = page.locator(`.calendar-lane[data-date="${day}"] .calendar-task`);
    await expect(task).toContainText('đi làm');
    await expect(task.locator('.task-time')).toHaveText('08:00–17:00');
  }
  await expect(page.locator('.calendar-lane[data-date="2026-11-28"] .calendar-task')).toHaveCount(0);
  await expect(page.locator('.calendar-lane[data-date="2026-11-29"] .calendar-task')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.calendar-task')).toHaveCount(5);
});

test('Hoàn tác bỏ toàn bộ nhóm việc cả tuần', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await input.fill('cả tuần đi làm từ 8h sáng đến 5h chiều trừ thứ 7 và chủ nhật');
  await input.press('Enter');
  await expect(page.locator('.calendar-task')).toHaveCount(5);
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.calendar-task')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.calendar-task')).toHaveCount(0);
});
