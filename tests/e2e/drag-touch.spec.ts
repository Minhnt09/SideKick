import { editorSubmit } from '../editor-selectors';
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
      if (width >= 1024) await page.getByLabel('Mật độ lịch').selectOption('standard');
      await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
      await page.getByLabel('Tên', { exact: true }).fill('Cảm ứng');
      await page.getByLabel('Giờ bắt đầu').fill('07:00');
      await page.getByLabel('Giờ kết thúc').fill('10:00');
      await page.locator(editorSubmit).click();
      await expect(page.locator('form.form-panel')).toHaveCount(0);
      const cdp = await context.newCDPSession(page);
      await page.locator('.task-open').scrollIntoViewIfNeeded();
      const original = await page.evaluate(() => window.scrollY);
      const body = await page.locator('.task-open').boundingBox();
      if (!body) throw new Error('Không có khối cảm ứng');
      expect(
        await page.evaluate(
          ({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.task-open'),
          { x: body.x + body.width / 2, y: body.y + 40 },
        ),
      ).toBe(true);
      await touch(cdp, page, body.x + body.width / 2, body.y + 40, -48);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(original + 10);
      await expect(page.locator('.task-time')).toHaveText('07:00–10:00');
      await page.locator('.move-handle').scrollIntoViewIfNeeded();
      const handle = await page.locator('.move-handle').boundingBox();
      if (!handle) throw new Error('Không có tay cầm');
      expect(handle.width).toBe(44);
      expect(handle.height).toBe(44);
      const before = await page.evaluate(() => window.scrollY);
      await touch(cdp, page, handle.x + 20, handle.y + 20, 24);
      await expect(page.locator('.task-time')).toHaveText('07:30–10:30');
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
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

test('Vuốt ngang qua ranh giới tuần không mở form hay tạo việc', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date('2026-11-29T14:00:00+07:00'));
  await page.goto('/');
  const selected = page.locator('.day-heading.selected time');
  await expect(selected).toHaveAttribute('datetime', '2026-11-29');
  const cdp = await context.newCDPSession(page);
  for (const [start, end, day] of [
    [290, 90, '2026-11-30'],
    [90, 290, '2026-11-29'],
  ] as const) {
    const touchPoints = (x: number) => [{ x, y: 420 }];
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: touchPoints(start),
    });
    for (let i = 1; i <= 6; i++)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: touchPoints(start + ((end - start) * i) / 6),
      });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(selected).toHaveAttribute('datetime', day);
    await expect(page.locator('.planner-dialog,.calendar-task')).toHaveCount(0);
  }
});
