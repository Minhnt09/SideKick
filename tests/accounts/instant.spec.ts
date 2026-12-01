import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
const local = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }),
);
if (new URL(local.API_URL).hostname !== '127.0.0.1') throw Error('Local only');
const admin = createClient(local.API_URL, local.SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const config = {
  enabled: true,
  supabaseUrl: local.API_URL,
  publishableKey: local.PUBLISHABLE_KEY,
  environment: 'local',
  registration: 'public',
  readOnly: false,
  emailConfirmationRequired: false,
  apiProxy: true,
};
for (const width of [1280, 390])
  test(`instant signup ${width}: own session, resumed form, sync, duplicate email and fresh login`, async ({
    page,
    context,
    browser,
  }) => {
    const settings = await (
      await fetch(local.API_URL + '/auth/v1/settings', {
        headers: { apikey: local.PUBLISHABLE_KEY },
      })
    ).json();
    test.skip(
      settings.disable_signup || !settings.mailer_autoconfirm,
      'Requires local-auth-mode instant; existing confirmation tests run separately',
    );
    const email = `instant-${randomUUID()}@example.test`,
      password = 'Instant-Fixture-Only-394!';
    let id: string | undefined;
    try {
      await page.setViewportSize({ width, height: 844 });
      await context.route('**/account-config.json', (r) => r.fulfill({ json: config }));
      await context.route(local.API_URL + '/**', (r) => r.abort('failed'));
      const proxy = async (route: import('@playwright/test').Route) => {
        const url = new URL(route.request().url());
        const response = await route.fetch({
          url: local.API_URL + url.pathname.replace('/api/supabase', '') + url.search,
        });
        await route.fulfill({ response });
      };
      await context.route('**/api/supabase/**', proxy);
      await page.goto('/note');
      await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
      await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Gửi lại email xác minh', exact: true }),
      ).toHaveCount(0);
      await expect(page.getByRole('dialog')).toContainText('không cần chờ email xác minh');
      await page.getByLabel('Email', { exact: true }).fill(email);
      await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
      await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
      await expect(
        page.getByText('✓ Tạo tài khoản thành công. Bạn đã đăng nhập.', { exact: true }),
      ).toBeVisible();
      const users = await admin.auth.admin.listUsers();
      const user = users.data.users.find((u) => u.email === email);
      id = user?.id;
      expect(id).toBeTruthy();
      expect(user?.email_confirmed_at).toBeTruthy();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.locator('.account-avatar')).toHaveAttribute(
        'aria-label',
        `Đã đăng nhập: ${email}`,
      );
      await page.getByLabel('Tên', { exact: true }).fill('Instant signup note');
      await page.getByLabel('Nội dung', { exact: true }).fill('No confirmation email required');
      await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
      await expect(page.getByLabel('Trạng thái đồng bộ', { exact: true })).toHaveText('Đã đồng bộ');
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
      await expect(page.getByText('✓ Đã đăng xuất.', { exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
      await page.getByLabel('Email', { exact: true }).fill(email);
      await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
      await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
      await expect(page.getByRole('alert')).toContainText('Email đã có tài khoản');
      const fresh = await browser.newContext();
      try {
        await fresh.route('**/account-config.json', (r) => r.fulfill({ json: config }));
        await fresh.route(local.API_URL + '/**', (r) => r.abort('failed'));
        await fresh.route('**/api/supabase/**', proxy);
        const second = await fresh.newPage();
        await second.goto('/note');
        await second.getByRole('button', { name: 'Menu', exact: true }).click();
        await second.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
        await second.getByLabel('Email', { exact: true }).fill(email);
        await second.getByLabel('Mật khẩu', { exact: true }).fill(password);
        await second.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
        await expect(second.getByText('Instant signup note', { exact: true })).toBeVisible();
      } finally {
        await fresh.close();
      }
    } finally {
      if (!id) {
        const users = await admin.auth.admin.listUsers();
        id = users.data.users.find((u) => u.email === email)?.id;
      }
      if (id) await admin.auth.admin.deleteUser(id);
    }
  });
