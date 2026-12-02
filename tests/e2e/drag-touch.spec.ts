import { expect, test, type Page, type CDPSession } from '@playwright/test';
test.use({ hasTouch: true });
async function touch(cdp: CDPSession, page: Page, x: number, y: number, dy: number) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 8; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y + (dy * i) / 8 }],
    });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  }
  await page.waitForTimeout(120); // Dừng ngón tay trước khi nhấc để không tạo quán tính cuộn.
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
for (const width of [390, 1180])
  test(
    'cảm ứng ' + width + ': thân khối cuộn, tay cầm kéo không cuộn',
    async ({ page, context }) => {
      await page.clock.setFixedTime(new Date('2026-11-23T12:00:00+07:00'));
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
      await page.getByLabel('Tên', { exact: true }).fill('Cảm ứng');
      await page.getByLabel('Giờ bắt đầu').fill('07:00');
      await page.getByLabel('Giờ kết thúc').fill('10:00');
      await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
      await expect(page.locator('form.form-panel')).toHaveCount(0);
      const cdp = await context.newCDPSession(page),
        grid = page.locator('.calendar-scroll');
      const original = await grid.evaluate((el) => el.scrollTop);
      await page.locator('.task-open').scrollIntoViewIfNeeded();
      const body = await page.locator('.task-open').boundingBox();
      if (!body) throw new Error('Không có khối cảm ứng');
      expect(
        await page.evaluate(
          ({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.task-open'),
          { x: body.x + body.width / 2, y: body.y + 40 },
        ),
      ).toBe(true);
      await touch(cdp, page, body.x + body.width / 2, body.y + 40, -48);
      await expect.poll(() => grid.evaluate((el) => el.scrollTop)).toBeGreaterThan(original + 10);
      await expect(page.locator('.task-time')).toHaveText('07:00–10:00');
      await grid.evaluate((el) => (el.scrollTop = 0));
      const handle = await page.locator('.move-handle').boundingBox();
      if (!handle) throw new Error('Không có tay cầm');
      expect(handle.width).toBe(44);
      expect(handle.height).toBe(44);
      const before = await grid.evaluate((el) => el.scrollTop);
      await touch(cdp, page, handle.x + 20, handle.y + 20, 24);
      await expect(page.locator('.task-time')).toHaveText('07:30–10:30');
      expect(await grid.evaluate((el) => el.scrollTop)).toBe(before);
      await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
      await expect(page.locator('.task-time')).toHaveText('07:00–10:00');
      const resize = await page.locator('.resize-handle').boundingBox();
      if (!resize) throw new Error('Không có mép dưới');
      expect(resize.width).toBe(44);
      expect(resize.height).toBe(44);
      await touch(cdp, page, resize.x + 20, resize.y + 20, -12);
      await expect(page.locator('.task-time')).toHaveText('07:00–09:45');
    },
  );
