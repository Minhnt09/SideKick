const { test, expect } = require('@playwright/test');
const path = require('node:path');
const { pathToFileURL } = require("node:url");
test.use({ channel: "chrome" });

const url = pathToFileURL(path.join(__dirname, 'palette.html')).href;
const output = path.join(__dirname, 'images');
const palette = {
  light: { page: 'F5F6F7', ink: '1C252D', muted: '51606C', surface: 'FFFFFF', sunday: 'A12835', selected: 'E2E8ED', drop: 'EBEEF1' },
  dark: { page: '1B2026', ink: 'F0F3F5', muted: 'AEB9C3', surface: '232A31', sunday: 'FF9AA1', selected: '353F49', drop: '2A323A' }
};
const colors = {
  blue: [['E7F0FF', '153B71', '4A6EA6'], ['202F47', 'D5E5FF', '86ABEF']],
  green: [['E7F4EA', '17472E', '487856'], ['22382B', 'CCF1D6', '81C899']],
  orange: [['FFF2D5', '543400', '956000'], ['412F15', 'FFE4A8', 'F6BA62']],
  purple: [['F1E9FA', '472B65', '795498'], ['362943', 'ECDAFC', 'C09AE2']],
  cyan: [['E3F4F6', '13434D', '387480'], ['19363D', 'C9EFF5', '73C4D3']],
  slate: [['EBEDF0', '363B44', '626B77'], ['30343D', 'E2E7EE', 'A7AFBC']]
};
const screens = [
  ['phone', 390, 844],
  ['tablet', 768, 1024],
  ['desktop', 1440, 900]
];
const rgb = (hex) => 'rgb(' + hex.match(/../g).map((channel) => parseInt(channel, 16)).join(', ') + ')';

test('lỗi giữ nguyên và thành công tự tắt ở cả chế độ sáng và tối', async ({ browser }) => {
  test.setTimeout(60_000);
  for (const [theme, tokens] of Object.entries(palette)) {
    const page = await browser.newPage({ colorScheme: theme, reducedMotion: 'reduce' });
    const time = new Date('2026-11-29T09:00:00+07:00');
    await page.clock.install({ time });
    await page.clock.pauseAt(new Date(time.getTime() + 1000));

    for (const [screen, width, height] of screens) {
      await page.setViewportSize({ width, height });
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      const fontFaces = await page.evaluate(() => Array.from(document.fonts).filter(face => face.status === 'loaded').map(face => face.weight));
      expect(new Set(fontFaces)).toEqual(new Set(['400', '600', '700']));
      await expect(page.locator('.task')).toHaveCount(12);
      await expect(page.locator('.task.is-done')).toHaveCount(6);
      await expect(page.locator('.day-number.sunday-number')).toHaveCSS('color', rgb(tokens.sunday));
      await expect(page.locator('.week-day.is-selected')).toHaveCSS('background-color', rgb(tokens.selected));
      await expect(page.locator('.drop-zone')).toHaveCSS('background-color', rgb(tokens.drop));
      await expect(page.locator('.drop-zone')).toHaveCSS('border-top-style', 'dashed');

      for (const [name, modes] of Object.entries(colors)) {
        const [background, foreground, border] = modes[theme === 'light' ? 0 : 1].map(rgb);
        const normal = page.locator('.task:not(.is-done)[data-color="' + name + '"]');
        const done = page.locator('.task.is-done[data-color="' + name + '"]');
        await expect(normal).toHaveCSS('background-color', background);
        await expect(normal).toHaveCSS('color', foreground);
        await expect(normal).toHaveCSS('border-left-color', border);
        await expect(done).toHaveCSS('background-color', rgb(tokens.page));
        await expect(done).toHaveCSS('color', rgb(tokens.muted));
        await expect(done).toHaveCSS('border-left-color', border);
      }

      const bounds = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        clipped: [...document.querySelectorAll('.task')].filter(task =>
          task.scrollWidth > task.clientWidth || task.scrollHeight > task.clientHeight
        ).map(task => task.textContent)
      }));
      console.log(screen, theme, bounds);
      expect(bounds.width).toBe(width);
      expect(bounds.clipped).toEqual([]);
      await page.screenshot({ path: path.join(output, screen + '-' + theme + '.png'), fullPage: true });
    }

    const field = page.getByLabel('Giờ kết thúc');
    const save = page.getByRole('button', { name: 'Lưu thay đổi' });
    const error = page.getByRole('alert');
    const success = page.locator('[data-notice="success"]');
    await expect(field).toHaveCSS('border-top-color', rgb(tokens.muted));
    await expect(save).toHaveCSS('border-top-color', rgb(tokens.muted));
    await expect(page.getByRole('checkbox', { name: 'Đã xong' })).toHaveCSS('border-top-color', rgb(tokens.muted));
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Hoàn tác' })).toBeFocused();
    await expect(page.getByRole('button', { name: 'Hoàn tác' })).toHaveCSS('outline-color', rgb(tokens.ink));

    await field.fill('08:30');
    await save.click();
    await expect(error).toBeVisible();
    await expect(error.locator('strong')).toHaveText(/^Lỗi:/);
    await expect(error.locator('[data-icon="warning"]')).toBeVisible();
    await expect(error).toHaveCSS('border-top-width', '2px');
    await expect(error).toHaveCSS('border-top-color', rgb(tokens.muted));
    await expect(success).toBeHidden();
    await page.clock.runFor(6000);
    await expect(error).toBeVisible();

    await field.fill('10:15');
    await save.click();
    await expect(error).toBeHidden();
    await expect(success.getByRole('status')).toContainText('Đã lưu thay đổi');
    await expect(success.locator('[data-icon="check"]')).toBeVisible();
    await expect(success).toHaveCSS('background-color', rgb(tokens.surface));
    const undo = success.getByRole('button', { name: 'Hoàn tác' });
    await expect(undo).toBeVisible();
    await expect(undo).toHaveCSS('background-color', rgb(tokens.ink));
    await page.clock.runFor(4999);
    await expect(success).toBeVisible();
    await page.clock.runFor(1);
    await expect(success).toBeHidden();
    await page.close();
  }
});
