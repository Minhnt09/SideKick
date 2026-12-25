import { expect, test, type Page } from '@playwright/test';
import { editorSubmit } from '../editor-selectors';

async function add(page: Page, start = '22:00', end = '23:00') {
  const addButton = page.getByRole('button', { name: '+ Thêm việc' });
  await page.locator('.calendar-lane:visible').first().waitFor();
  await addButton.scrollIntoViewIfNeeded();
  if (await page.evaluate(() => window.scrollY > 200)) {
    await expect(page.locator('.calendar-days')).toHaveClass(/condensed/);
  }
  await addButton.click();
  await page.locator('[name=title]').fill('Đối soát');
  await page.locator('[name=body]').fill('Bảng tổng hợp');
  await page.locator('[name=start]').fill(start);
  await page.locator('[name=end]').fill(end);
  await page.locator('.planner-dialog .swatches [data-color=rose]').click();
  await page.locator(editorSubmit).click();
  await expect(page.locator('.planner-dialog')).toHaveCount(0);
  await page.locator('.task-open').first().waitFor();
}
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-23T12:00:00+07:00'));
  await page.goto('/');
});
for (const width of [320, 390, 1440]) {
  test('Sửa việc cuối ngày, lưu và giữ vị trí cuộn ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 });
    if (width >= 1024) await page.getByLabel('Mật độ lịch').selectOption('standard');
    await add(page);
    const task = page.locator('.task-open');
    await task.scrollIntoViewIfNeeded();
    // Wait for the sticky weekday row to shrink before measuring the scroll position.
    await expect(page.locator('.calendar-days')).toHaveClass(/condensed/);
    await task.click({ trial: true });
    const y = await page.evaluate(() => window.scrollY);
    expect(y).toBeGreaterThan(200);
    await task.click();
    const modal = page.getByRole('dialog', { name: 'Sửa việc' });
    await expect(modal).toBeVisible();
    await expect
      .poll(async () =>
        modal.evaluate((el) =>
          Math.abs(
            el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2 - innerWidth / 2,
          ),
        ),
      )
      .toBeLessThan(2);
    expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
    await modal.locator('[name=title]').fill('Đã kiểm tra');
    await page.keyboard.press('Control+Enter');
    await expect(task).toContainText('Đã kiểm tra');
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
    await task.click();
    await modal.locator('app-date-field button[aria-expanded]').click();
    await page.keyboard.press('Escape');
    await expect(modal).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
  });
}
test('Nhân đôi kế hoạch, cảnh báo trùng giờ, sửa độc lập và hoàn tác', async ({ page }) => {
  await add(page);
  const cards = page.locator('.calendar-task');
  await expect(page.locator('.task-check, .calendar-task.completed')).toHaveCount(0);
  await cards.locator('.task-open').click({ button: 'right' });
  await expect(page.getByRole('button', { name: /đánh dấu hoàn thành/i })).toHaveCount(0);
  await page.getByRole('button', { name: 'Nhân đôi' }).click();
  await expect(page.locator('[name=start]')).toHaveValue('23:00');
  await expect(page.locator('[name=end]')).toHaveValue('24:00');
  await expect(page.locator('[name=body]')).toHaveValue('Bảng tổng hợp');
  await expect(page.locator('[name=color]')).toHaveValue('rose');
  await page.locator('[name=start]').fill('22:30');
  await expect(page.locator('.time-warning')).toContainText('Đối soát');
  await page.locator('[name=start]').fill('23:00');
  await page.locator('[name=title]').fill('Bản sao');
  await page.getByRole('button', { name: 'Tạo bản sao' }).click();
  await expect(cards).toHaveCount(2);
  await expect(cards.filter({ hasText: 'Đối soát' })).toHaveCount(1);
  await expect(cards.filter({ hasText: 'Bản sao' })).toHaveCount(1);
  await page.keyboard.press('Control+z');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Đối soát');
});
test('Ctrl+D cuối ngày và thao tác nhanh bằng chuột phải', async ({ page }) => {
  await add(page, '23:30', '24:00');
  const task = page.locator('.task-open');
  await task.focus();
  await page.keyboard.press('Control+d');
  await expect(page.getByRole('dialog', { name: 'Nhân đôi việc' })).toBeVisible();
  await expect(page.locator('.planner-dialog').getByLabel('Ngày', { exact: true })).toHaveValue(
    '24/11/2026',
  );
  await expect(page.locator('[name=start]')).toHaveValue('23:30');
  await page.keyboard.press('Escape');
  await task.click({ button: 'right' });
  await page.getByRole('button', { name: 'Đổi màu' }).hover();
  await page.locator('.task-menu [data-color=green]').click();
  await expect(page.locator('.calendar-task')).toHaveAttribute('data-color', 'green');
  await task.click({ button: 'right' });
  await page.getByText('Chuyển sang ngày mai', { exact: true }).click();
  await expect(page.locator('[data-date="2026-11-24"] .task-open')).toBeVisible();
  await task.click({ button: 'right' });
  await page.getByRole('button', { name: 'Đổi thời gian' }).click();
  await expect(page.locator('[name=start]')).toBeFocused();
  await page.keyboard.press('Escape');
  await task.click({ button: 'right' });
  await page.locator('.task-menu .delete-task').click();
  await expect(task).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect(task).toHaveCount(1);
});
test('Kéo tạo khoảng giờ và Alt kéo sao chép sang cột khác', async ({ page }) => {
  await page.getByLabel('Mật độ lịch').selectOption('standard');
  const lane = page.locator('.calendar-lane').first();
  await lane.waitFor();
  const box = (await lane.boundingBox())!;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + 48);
  await page.mouse.down();
  await page.mouse.move(x, box.y + 120, { steps: 6 });
  await expect(page.locator('.slot-range')).toHaveText('07:00–08:30');
  await page.mouse.up();
  await expect(page.locator('[name=start]')).toHaveValue('07:00');
  await expect(page.locator('[name=end]')).toHaveValue('08:30');
  await page.locator('[name=title]').fill('Báo cáo');
  await page.locator(editorSubmit).click();
  const task = page.locator('.task-open');
  await task.waitFor();
  const card = (await task.boundingBox())!;
  await page.mouse.move(x, card.y + 12);
  await page.keyboard.down('Alt');
  await page.mouse.down();
  await page.mouse.move(x + box.width, card.y + 36, { steps: 6 });
  await expect(page.locator('.drag-feedback')).toContainText('nhân đôi');
  await page.mouse.up();
  await page.keyboard.up('Alt');
  await expect(page.locator('.task-time')).toHaveText(['07:00–08:30', '07:30–09:00']);
  await page.reload();
  await expect(task).toHaveCount(2);
});
test.describe('Cảm ứng', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('Nhấn giữ mở menu và chạm nhân đôi', async ({ page, context, browserName }) => {
    await add(page, '08:00', '09:00');
    const task = page.locator('.task-open');
    await task.scrollIntoViewIfNeeded();
    await task.tap({ trial: true });
    const box = (await task.boundingBox())!;
    if (browserName === 'webkit') {
      // Playwright has no WebKit API to hold a real touch contact.
      const point = {
        pointerType: 'touch',
        pointerId: 4,
        isPrimary: true,
        clientX: box.x + box.width / 2,
        clientY: box.y + 20,
      };
      await task.dispatchEvent('pointerdown', point);
      await expect(page.locator('.task-menu')).toBeVisible();
      await task.dispatchEvent('pointerup', point);
    } else {
      const cdp = await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: box.x + box.width / 2, y: box.y + 20 }],
      });
      await expect(page.locator('.task-menu')).toBeVisible();
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await page.getByRole('button', { name: 'Nhân đôi' }).tap();
    await expect(page.locator('[name=start]')).toHaveValue('09:00');
  });
});

test('Menu trên lịch mở đúng ô giờ kể cả khi chưa tải biểu mẫu', async ({ page }) => {
  const quick = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await quick.fill('7h đi học');
  await quick.press('Enter');
  const row = page.locator('.task-open');
  await row.click({ button: 'right' });
  await page.getByRole('button', { name: 'Đổi thời gian' }).click();
  await expect(page.locator('[name=start]')).toBeFocused();
  await page.keyboard.press('Escape');
  await row.click({ button: 'right' });
  await page.mouse.click(1, 1);
  await expect(page.locator('.task-menu')).not.toBeVisible();
});

test('Nhân đôi ngay từ popup giữ bản gốc khi hủy', async ({ page }) => {
  await add(page);
  const task = page.locator('.task-open');
  await task.click();
  const modal = page.locator('.planner-dialog');
  await modal.getByRole('button', { name: 'Nhân đôi', exact: true }).click();
  await expect(modal.getByRole('heading')).toHaveText('Nhân đôi việc');
  await expect(modal.locator('[name=start]')).toHaveValue('23:00');
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
  await expect(task).toHaveCount(1);
  await expect(page.locator('.task-time')).toHaveText('22:00–23:00');
});
