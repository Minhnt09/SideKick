import { expect, test } from '@playwright/test';
import { reviewPath } from './review-output';
for (const width of [390, 1440]) {
  test('biểu tượng đổi giao diện bằng bàn phím và lưu lựa chọn ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: 'dark' });
    const cspErrors: string[] = [];
    page.on('console', message => { if (message.text().includes('Content Security Policy')) cspErrors.push(message.text()); });
    await page.goto('/');
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-theme', 'dark');
    for (const [label, value] of [['Chuyển sang giao diện sáng', 'light'], ['Chuyển sang giao diện tối', 'dark']] as const) {
      await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
      const button = page.getByRole('button', { name: label, exact: true });
      await button.focus();
      await button.press('Enter');
      await expect(root).toHaveAttribute('data-theme', value);
      expect((await page.locator('.theme-toggle').boundingBox())?.height).toBeGreaterThanOrEqual(44);
      await page.reload();
      await expect(root).toHaveAttribute('data-theme', value);
      const background = await root.evaluate(element => getComputedStyle(element).getPropertyValue('--calendar-background').trim());
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', background);
      await page.emulateMedia({ colorScheme: value === 'light' ? 'dark' : 'light' });
      await expect(root).toHaveAttribute('data-theme', value);
      await page.screenshot({ path: reviewPath('theme-toggle/' + width + '-' + value + '.png') });
    }
    expect(cspErrors).toEqual([]);
  });
}
test('giao diện áp dụng trước khi app chạy và storage lỗi không chặn app', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('sidekick-theme', 'dark');
    const observer = new MutationObserver(() => {
      if (document.querySelector('app-root')) {
        document.documentElement.dataset['firstTheme'] = document.documentElement.dataset['theme'];
        observer.disconnect();
      }
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-first-theme', 'dark');
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new DOMException('blocked', 'SecurityError'); };
    Storage.prototype.setItem = () => { throw new DOMException('blocked', 'SecurityError'); };
  });
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
  await page.getByRole('button', { name: 'Chuyển sang giao diện tối', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
