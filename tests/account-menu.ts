import { expect, type Page } from '@playwright/test';

export async function openSettings(page: Page) {
  const settings = page.getByRole('button', { name: 'Cài đặt', exact: true });
  await expect(settings).toBeVisible();
  if ((await settings.getAttribute('aria-expanded')) !== 'true') await settings.click();
}

export async function openAccountMenu(page: Page) {
  await openSettings(page);
  const toggle = page.locator('.account-menu-toggle');
  await expect(toggle).toHaveAccessibleName('Tài khoản');
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
  await expect(page.getByRole('navigation', { name: 'Menu tài khoản' })).toBeVisible();
}

export async function openAccountDetails(page: Page) {
  await openAccountMenu(page);
  await page.getByRole('navigation', { name: 'Menu tài khoản' })
    .getByRole('button', { name: 'Tài khoản', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Menu tài khoản' })).toHaveCount(0);
  await expect(page.locator('.account-details')).toBeVisible();
}
