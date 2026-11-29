import { expect, test } from '@playwright/test';

test('Chủ nhật tối dùng riêng màu số ngày lớn và token số nhỏ', async ({page}) => {
  await page.emulateMedia({colorScheme:'dark'});
  await page.clock.setFixedTime(new Date('2026-11-29T12:00:00+07:00'));
  await page.goto('/');
  await expect(page.locator('.date-number.sunday')).toHaveCSS('color','rgb(255, 107, 118)');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--sunday-small-text').trim())).toBe('#ff9aa1');
});
