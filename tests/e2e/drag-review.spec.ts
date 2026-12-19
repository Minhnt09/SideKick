import { reviewPath } from './review-output';
import { expect, test } from '@playwright/test';
test('ảnh đang kéo ở tám cấu hình, reduced motion và không tràn ngang', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-23T12:00:00+07:00') });
  await page.goto('/');
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Họp nhóm thiết kế');
  await page.getByLabel('Giờ bắt đầu').fill('07:00');
  await page.getByLabel('Giờ kết thúc').fill('09:00');
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await page.clock.runFor(5000);
  await expect(page.getByRole('status')).toHaveCount(0);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const [width, height] of [
      [390, 844],
      [768, 1024],
      [1024, 900],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      const box = await page.locator('.task-open').boundingBox();
      if (!box) throw new Error('Không có khối');
      expect(
        await page.evaluate(
          ({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.task-open'),
          { x: box.x + Math.min(8, box.width / 4), y: box.y + 12 },
        ),
      ).toBe(true);
      await page.mouse.move(box.x + Math.min(8, box.width / 4), box.y + 12);
      await page.mouse.down();
      await page.mouse.move(box.x + Math.min(8, box.width / 4), box.y + 36, { steps: 8 });
      await expect(page.locator('.drag-preview')).toBeVisible();
      await expect(page.locator('.drop-target')).toHaveCount(1);
      await expect(page.locator('.drag-origin')).toHaveCSS('opacity', '0.5');
      await expect(page.locator('.drag-preview')).toHaveCSS('transition-duration', '0s');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: reviewPath('phase-3/' + width + '-' + colorScheme + '.png'),
        fullPage: false,
      });
      await expect(page.locator('.drag-preview')).toBeVisible();
      await page.keyboard.press('Escape');
      await page.mouse.up();
      await expect(page.getByRole('dialog', { name: 'Chi tiết việc' })).toHaveCount(0);
      await expect(page.locator('.task-time')).toHaveText('07:00–09:00');
    }
  }
});

test('ảnh Chi tiêu và các đích thả ở tám cấu hình', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-23T12:00:00+07:00') });
  await page.goto('/');
  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  await page.getByRole('button', { name: 'Tuần', exact: true }).click();
  await page.getByRole('button', { name: '+ Thêm khoản chi' }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Ăn trưa');
  await page.getByLabel('Số tiền VND').fill('50000');
  await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await page.clock.runFor(5000);
  await expect(page.getByRole('status')).toHaveCount(0);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const [width, height] of [
      [390, 844],
      [768, 1024],
      [1024, 900],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.evaluate(() => document.fonts.ready);
      if (width >= 1024) {
        const source = await page.locator('.expense-card .task-open').boundingBox(),
          lane = await page.locator('.expense-day').first().boundingBox();
        if (!source || !lane) throw new Error('Không có ô khoản chi');
        await page.mouse.move(source.x + source.width / 2, source.y + 12);
        await page.mouse.down();
        await page.mouse.move(source.x + source.width / 2 + lane.width, source.y + 12, {
          steps: 8,
        });
        await expect(page.locator('.expense-week .drop-target')).toHaveCount(1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: reviewPath('phase-3/expenses-' + width + '-' + colorScheme + '.png'),
        fullPage: false,
      });
      if (width >= 1024) {
        await expect(page.locator('.expense-week .drop-target')).toHaveCount(1);
        await page.keyboard.press('Escape');
        await page.mouse.up();
        await expect(page.locator('[data-expense-date="2026-11-23"] .expense-card')).toHaveCount(1);
      }
    }
  }
});
