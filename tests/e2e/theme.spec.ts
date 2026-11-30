import { expect, test } from '@playwright/test';
import { reviewPath } from './review-output';

for (const width of [390, 1440]) {
  test('giao diện lưu lựa chọn, bàn phím và tự động ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: 'dark' });
    const cspErrors: string[] = [];
    page.on('console', (message) => {
      if (message.text().includes('Content Security Policy')) cspErrors.push(message.text());
    });
    await page.goto('/');
    const root = page.locator('html');
    const auto = page.getByRole('button', { name: 'Tự động', exact: true });
    await expect(auto).toHaveAttribute('aria-pressed', 'true');
    await expect(root).toHaveAttribute('data-theme', 'dark');
    for (const [label, value] of [['Sáng', 'light'], ['Tối', 'dark']] as const) {
      const button = page.getByRole('button', { name: label, exact: true });
      await button.focus();
      await button.press('Enter');
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      expect(await button.evaluate((element) => getComputedStyle(element).textDecorationLine)).toContain('underline');
      await page.reload();
      await expect(root).toHaveAttribute('data-theme', value);
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      const background = await root.evaluate((element) => getComputedStyle(element).getPropertyValue('--calendar-background').trim());
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', background);
      await page.emulateMedia({ colorScheme: value === 'light' ? 'dark' : 'light' });
      await expect(root).toHaveAttribute('data-theme', value);
      await page.screenshot({ path: reviewPath('v0.2.2/' + width + '-' + value + '.png'), fullPage: false });
    }
    await auto.click();
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(root).toHaveAttribute('data-theme', 'light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(auto).toHaveAttribute('aria-pressed', 'true');
    await expect(root).toHaveAttribute('data-theme', 'dark');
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
  await expect(page.getByRole('button', { name: 'Tự động', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Tối', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
