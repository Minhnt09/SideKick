import { expect, test } from '@playwright/test';
test('hai trang trong cùng browser context mở app', async ({ context, page }) => {
  const second = await context.newPage();
  await page.goto('/');
  await second.goto('/');
  await expect(page.getByRole('heading', { name: 'SideKick', exact: true })).toBeVisible();
  await expect(second.getByRole('heading', { name: 'SideKick', exact: true })).toBeVisible();
});

for (const width of [390, 1440])
  test('SideKick mở cài đặt từ thanh chính ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page).toHaveTitle('SideKick');
    await expect(page.getByRole('heading', { name: 'SideKick', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Cài đặt/ })).toBeVisible();
    await expect(
      page.locator('.main-navigation').getByRole('button', { name: 'Sao lưu', exact: true }),
    ).toHaveCount(0);
    await page.locator('.settings-toggle').click();
    await page.getByRole('button', { name: /Dữ liệu và sao lưu/ }).click();
    await expect(page.getByRole('heading', { name: 'Sao lưu', exact: true })).toBeVisible();
  });

test('logo SideKick và favicon theo giao diện sáng tối', async ({ page }) => {
  await page.goto('/');
  for (const [label, theme] of [['Chuyển sang giao diện tối', 'dark'], ['Chuyển sang giao diện sáng', 'light']]) {
    await page.locator('.settings-toggle').click();
    await page.getByRole('button', { name: label, exact: true }).click();
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', `/icons/${theme}.svg`);
    const logo = page.locator('h1 img');
    await expect(logo).toHaveAttribute('src', '/icons/mark.svg');
    await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await page.reload();
    await expect(page.locator('body')).toHaveCSS('background-color', theme === 'dark' ? 'rgb(22, 24, 22)' : 'rgb(243, 244, 242)');
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', `/icons/${theme}.svg`);
  }
});
