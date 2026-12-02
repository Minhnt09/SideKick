import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
const env = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }),
);
if (new URL(env.API_URL).hostname !== '127.0.0.1') throw new Error('Local only');
const admin = createClient(env.API_URL, env.SERVICE_ROLE_KEY, { auth: { persistSession: false } });
test('installed production shell: write with real offline network, reload offline, reconnect and recover on blank device', async ({
  page,
  context,
  browser,
}) => {
  const email = `pwa-${randomUUID()}@example.test`,
    password = 'Fixture-Password-094!';
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  try {
    await page.goto('/');
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'SideKick', exact: true })).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 30000 })
      .toBe(true);
    await page.getByRole('button', { name: 'Note', exact: true }).click();
    await context.setOffline(true);
    await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
    await page.getByLabel('Tên', { exact: true }).fill('Offline PWA');
    await page.getByLabel('Nội dung', { exact: true }).fill('Giữ khi tải lại');
    await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/, exact: true }).click();
    await expect(page.getByLabel('Trạng thái đồng bộ', { exact: true })).toContainText(
      'Đã lưu trên máy',
    );
    await page.reload();
    await expect(page.getByRole('heading', { name: 'SideKick', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Note', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Danh sách', exact: true })).toContainText(
      'Offline PWA',
    );
    await context.setOffline(false);
    await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(true);
    await expect(page.getByLabel('Trạng thái đồng bộ', { exact: true })).toHaveText('Đã đồng bộ', {
      timeout: 40000,
    });
    const fresh = await browser.newContext();
    const second = await fresh.newPage();
    await second.goto('/');
    await second.getByRole('button', { name: 'Menu', exact: true }).click();
    await second.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await second.getByLabel('Email', { exact: true }).fill(email);
    await second.getByLabel('Mật khẩu', { exact: true }).fill(password);
    await second.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await second.getByRole('button', { name: 'Note', exact: true }).click();
    await expect(second.getByRole('region', { name: 'Danh sách', exact: true })).toContainText(
      'Giữ khi tải lại',
    );
    await fresh.close();
  } finally {
    await context.setOffline(false);
    await admin.auth.admin.deleteUser(data.user.id);
  }
});
