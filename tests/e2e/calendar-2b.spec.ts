import { editorSubmit } from '../editor-selectors';
import { expect, test, type Page } from '@playwright/test';

async function createTask(page: Page, title: string, start = '07:00', end = '08:00') {
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill(title);
  await page.getByLabel('Giờ bắt đầu', { exact: true }).fill(start);
  await page.getByLabel('Giờ kết thúc', { exact: true }).fill(end);
  await page.locator(editorSubmit).click();
  await expect(page.locator(".planner-dialog")).toHaveCount(0);
}
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-29T12:00:00+07:00'));
  await page.goto('/');
  if (page.viewportSize()!.width >= 1024) await page.getByLabel('Mật độ lịch').selectOption('standard');
});
test('ô trống mở form điền sẵn, focus tên, lỗi giữ bản nháp và chỉ ghi sau lưu', async ({
  page,
  context,
}) => {
  const second = await context.newPage();
  await second.goto('/');
  const lane = page.locator('.calendar-lane:visible').last();
  await lane.click({ position: { x: 30, y: 72 } });
  await expect(page.getByLabel('Tên', { exact: true })).toBeFocused();
  await expect(page.getByLabel('Ngày', { exact: true })).toHaveValue('29/11/2026');
  await expect(page.getByLabel('Giờ bắt đầu')).toHaveValue('07:30');
  await expect(page.getByLabel('Giờ kết thúc')).toHaveValue('08:30');
  await expect(second.locator('.calendar-task')).toHaveCount(0);
  await page.getByLabel('Tên', { exact: true }).fill('Bản nháp ô trống');
  await page.getByLabel('Giờ kết thúc').fill('07:00');
  await page.locator(editorSubmit).click();
  await expect(page.getByRole('alert')).toContainText('Giờ kết thúc');
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp ô trống');
  await expect(second.locator('.calendar-task')).toHaveCount(0);
  await page.getByLabel('Giờ kết thúc').fill('08:30');
  await page.locator(editorSubmit).click();
  await expect(second.locator('.calendar-task')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Hoàn tác', exact: true })).toBeEnabled();
});
test('chi tiết việc ngắn có đủ hành động, tích xong, đổi lịch, bỏ lịch và xóa đều hoàn tác', async ({
  page,
}) => {
  await createTask(page, 'Việc một phút', '07:00', '07:01');
  await page
    .locator('.calendar-task')
    .getByRole('button', { name: 'Việc một phút 07:00–07:01', exact: true })
    .click();
  const detail = page.getByRole('dialog', { name: 'Sửa việc' });
  for (const name of ['Nhân đôi', 'Xóa', 'Lưu thay đổi'])
    await expect(detail.getByRole('button', { name, exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('.task-open').click({button:'right'});
  await page.getByRole('button',{name:'Đánh dấu hoàn thành'}).click();
  await expect(page.locator('.calendar-task')).toHaveClass(/completed/);
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.calendar-task')).not.toHaveClass(/completed/);
  await page.locator('.calendar-task .task-open').click();
  await expect(detail).toBeVisible();
  await page.getByLabel('Giờ bắt đầu').fill('08:00');
  await page.getByLabel('Giờ kết thúc').fill('09:00');
  await page.locator(editorSubmit).click();
  await expect(page.locator('.calendar-task .task-time')).toHaveText('08:00–09:00');
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await page.locator('.calendar-task .task-open').click();
  await detail.getByRole('checkbox', {name:'Xếp lịch'}).uncheck();
  await page.locator(editorSubmit).click();
  await expect(page.locator('.calendar-task')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await page.locator('.calendar-task .task-open').click();
  page.once('dialog',d=>d.accept());
  await detail.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(page.locator('.calendar-task')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.calendar-task')).toHaveCount(1);
});
test('bốn việc trùng có một cột ở 1024px, hai cột mobile; nhãn mở đủ danh sách', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  for (const title of ['A', 'B', 'C', 'D']) await createTask(page, title);
  await expect(page.locator('.calendar-task')).toHaveCount(1);
  await expect(page.locator('.overlap-label')).toHaveText('+3 việc');
  const widths = await page
    .locator('.calendar-task')
    .evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().width));
  expect(widths[0]).toBeGreaterThan(48);
  await page.locator('.overlap-label').click();
  const overlap = page.getByRole('dialog', { name: 'Việc trùng giờ' });
  await expect(overlap.locator('.collision')).toHaveCount(4);
  await page.keyboard.press('Escape');
  await expect(overlap).not.toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.calendar-task')).toHaveCount(2);
  await expect(page.locator('.overlap-label')).toHaveText('+2 việc');
  for (const row of await page.locator('.day-task-row').all()) {
    const box = await row.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
  }
});
test('bàn phím mở ô trống, đổi lịch bằng form, giữ bản nháp qua mốc 1024', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  const slot = page.getByRole('button', { name: 'Thêm việc 29/11/2026 lúc 07:00', exact: true });
  await slot.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Tên', { exact: true })).toBeFocused();
  await page.getByLabel('Tên', { exact: true }).fill('Bản nháp từ lưới');
  await page.getByLabel('Mô tả', { exact: true }).fill('Giữ nội dung');
  for (const width of [1024, 768]) {
    await page.setViewportSize({ width, height: 1024 });
    await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp từ lưới');
    await expect(page.getByLabel('Mô tả', { exact: true })).toHaveValue('Giữ nội dung');
    await expect(page.getByLabel('Giờ bắt đầu')).toHaveValue('07:00');
    await expect(page.getByLabel('Giờ kết thúc')).toHaveValue('08:00');
  }
  await page.locator(editorSubmit).click();
  const opener = page.locator('.calendar-task .task-open');
  await page.keyboard.press('Tab');
  await opener.focus();
  await expect(opener).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Sửa việc' })).toBeVisible();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp từ lưới');
});
test('tiến độ tuần không tính chưa lịch, tuần khác và không chúc mừng tuần trống', async ({
  page,
}) => {
  await expect(page.getByText('Đã xong 0/0', { exact: true })).toBeVisible();
  await expect(page.getByText('Đã xong mọi việc trong tuần này', { exact: true })).toHaveCount(0);
  await createTask(page, 'Trong tuần');
  await page.locator('.task-check').click();
  await expect(page.getByText('Đã xong 1/1', { exact: true })).toBeVisible();
  await expect(page.getByText('Đã xong mọi việc trong tuần này', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Công việc', exact: true }).click();
  await page.getByRole('button', { name: '+ Thêm việc' }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Chưa lịch');
  await page.locator(editorSubmit).click();
  await page.getByRole('button', { name: 'Việc có lịch', exact: true }).click();
  await expect(page.getByText('Đã xong 1/1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Tuần sau', exact: true }).click();
  await expect(page.getByText('Đã xong 0/0', { exact: true })).toBeVisible();
  await expect(page.getByText('Đã xong mọi việc trong tuần này', { exact: true })).toHaveCount(0);
});

test('danh sách ngày xếp theo giờ, bàn phím mở chi tiết; ngày trống vẫn có lời mời', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await createTask(page, 'Việc muộn', '09:00', '10:00');
  await createTask(page, 'Việc sớm', '07:00', '08:00');
  const listButton = page.getByRole('button', { name: 'Xem danh sách việc', exact: true });
  await listButton.focus();
  await page.keyboard.press('Enter');
  const list = page.getByRole('region', { name: 'Việc trong ngày', exact: true });
  await expect(list).toBeFocused();
  await expect(list.locator('.day-task-row strong')).toHaveText(['Việc sớm', 'Việc muộn']);
  await list.locator('.day-task-row').first().focus();
  await page.keyboard.press('Enter');
  const detail = page.getByRole('dialog', { name: 'Sửa việc' });
  await expect(detail.getByLabel('Tên', {exact:true})).toHaveValue('Việc sớm');
  await expect(detail.getByLabel('Tên', {exact:true})).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(detail).toHaveCount(0);
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.getByRole('button', { name: 'Chọn ngày 28/11/2026' }).click();
  await expect(page.getByText('Nhấp vào ô trống để thêm việc.')).toHaveCount(0);
  await expect(page.getByText('Đã xong 0/2', { exact: true })).toBeVisible();
});
