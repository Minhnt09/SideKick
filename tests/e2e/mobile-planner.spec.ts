import { editorSubmit } from '../editor-selectors';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const width of [320, 390, 430]) {
  test(`điện thoại ${width}px: cài đặt gọn và một nút đổi sáng tối trực tiếp`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.clock.setFixedTime(new Date('2026-12-02T16:09:00+07:00'));
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await expect(page.locator('.day-heading')).toHaveCount(7);
    await expect(page.getByRole('button', { name: 'Đổi ngày', exact: true })).toHaveCount(0);
    await expect(page.locator('.theme-toggle')).toBeHidden();
    await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await page.getByRole('button', { name: 'Chuyển sang giao diện sáng', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('.theme-toggle')).toHaveText('');
    await page.getByRole('button', { name: 'Chuyển sang giao diện tối', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('button', { name: /^(Sáng|Tối)$/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('.theme-toggle')).toBeHidden();
    const grid = (await page.locator('.calendar-grid').boundingBox())!;
    expect(grid.y).toBeLessThan(350);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    const audit = await new AxeBuilder({ page }).analyze();
    expect(
      audit.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);
    await page.screenshot({ path: `tmp/mobile-planner-${width}-dark.png` });
  });
}

test('khách mở tài khoản từ cài đặt và từ thao tác thêm việc khi menu đóng', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/account-config.json', (route) =>
    route.fulfill({
      json: {
        enabled: true,
        supabaseUrl: 'https://fixture.supabase.co',
        publishableKey: 'sb_publishable_fixture',
        registration: 'public',
        environment: 'production',
        readOnly: false,
      },
    }),
  );
  await page.goto('/');
  await expect(page.locator('.account-menu-toggle')).toBeHidden();
  await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tài khoản', exact: true })).toBeVisible();
  await expect(page.locator('.account-avatar')).toBeVisible();
  await page.screenshot({ path: 'tmp/mobile-settings-menu.png' });
  await page.getByRole('button', { name: 'Tài khoản', exact: true }).click();
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Tài khoản SideKick' })).toBeVisible();
  await page.getByRole('button', { name: 'Đóng tài khoản', exact: true }).click();
  await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Tài khoản SideKick' })).toBeVisible();
  await expect(page.getByLabel('Email', { exact: true })).toBeInViewport();
  await page.getByRole('button', { name: 'Đóng tài khoản', exact: true }).click();
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.locator('.quick-pane .quick-toggle').click();
  await expect(page.getByRole('dialog', { name: 'Tài khoản SideKick' })).toBeVisible();
});

test('thêm khoản chi mở ngay ô nhập; thông báo trạng thái và hoàn tác biến mất sau một giây', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/chi-tieu');
  await page.getByRole('button', { name: '+ Thêm khoản chi', exact: true }).click();
  await expect(page.getByLabel('Nội dung', { exact: true })).toBeInViewport();
  await expect(page.getByLabel('Số tiền VND')).toBeInViewport();
  await page.screenshot({ path: 'tmp/mobile-expense-editor.png' });
  await page.getByLabel('Nội dung', { exact: true }).fill('Ăn trưa');
  await page.getByLabel('Số tiền VND').fill('45000');
  await page.locator(editorSubmit).click();
  await page.getByRole('button', {name: 'Theo ngày', exact: true}).click();
  await page.locator('.month-day[aria-pressed=true]').click();
  await expect(page.locator('.expense-day-details')).toContainText('Ăn trưa');
  await page
    .locator('.mobile-tabs')
    .getByRole('button', { name: 'Việc có lịch', exact: true })
    .click();
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Đi làm');
  await page.getByLabel('Giờ bắt đầu').fill('08:00');
  await page.getByLabel('Giờ kết thúc').fill('09:00');
  await page.clock.install();
  await page.locator(editorSubmit).click();
  await expect(page.locator('.calendar-task')).toContainText('Đi làm');
  await expect(page.locator('.task-check, .calendar-task.completed')).toHaveCount(0);
  await expect(page.locator('app-calendar').getByRole('progressbar')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Hoàn tác', exact: true })).toBeVisible();
  await page.clock.fastForward(900);
  await expect(page.locator('.notice')).toBeVisible();
  await page.clock.fastForward(101);
  await expect(page.locator('.notice')).toHaveCount(0);
});

test('Note mở danh sách ngay; chọn ghi chú mới mở ô soạn và không mất dữ liệu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/note');
  await expect(page.locator('.note-editor')).toBeHidden();
  await expect(page.locator('.notes-sidebar')).toBeInViewport();
  await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
  await expect(page.getByLabel('Tên', { exact: true })).toBeInViewport();
  await page.getByLabel('Tên', { exact: true }).fill('Việc cần nhớ');
  await page.getByLabel('Nội dung', { exact: true }).fill('Ghi chú đã lưu của tôi');
  await page.getByRole('button', { name: 'Lưu ngay', exact: true }).click();
  await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
  await page.getByRole('button', { name: 'Quay lại danh sách', exact: true }).click();
  await expect(page.locator('.note-editor')).toBeHidden();
  await page
    .locator('.mobile-tabs')
    .getByRole('button', { name: 'Việc có lịch', exact: true })
    .click();
  await page.locator('.calendar-hour').last().scrollIntoViewIfNeeded();
  await page.locator('.mobile-tabs').getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await expect(page.locator('.note-row').first()).toBeInViewport();
  await expect(page.locator('.note-preview')).toHaveText('Ghi chú đã lưu của tôi');
  await page.reload();
  await expect(page.locator('.note-editor')).toBeHidden();
  await expect(page.locator('.note-row').first()).toBeInViewport();
  await page.screenshot({ path: 'tmp/mobile-notes-list.png' });
  await page.locator('.note-open').click();
  await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('Ghi chú đã lưu của tôi');
  await expect(page.getByLabel('Tên', { exact: true })).toBeInViewport();
});

test('Nhập nhanh trong thanh lịch và ẩn tiến độ khi chưa hoàn thành việc', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const quick = page.getByRole('button', { name: 'Nhập nhanh', exact: true });
  const header = page.locator('.calendar-progress');
  await expect(quick).toBeVisible();
  await expect(quick).toHaveCSS('position', 'static');
  await expect(header).not.toContainText('Đã xong');
  await expect(header.locator('.week-ring')).toHaveCount(0);
  expect((await quick.boundingBox())!.y).toBeLessThan((await header.boundingBox())!.y + 60);
  expect((await page.locator('#selected-date-editor').boundingBox())!.width).toBeLessThan(50);
  await quick.click();
  const field = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await expect(field).toBeFocused();
  await field.fill('9h hôm nay họp nhóm');
  await field.press('Enter');
  await expect(header.locator('.week-ring')).toHaveCount(0);
  await page.getByLabel('Đóng Nhập nhanh').click();
  await page.evaluate(() => window.scrollBy(0, 450));
  await expect(quick).not.toBeInViewport();
});
