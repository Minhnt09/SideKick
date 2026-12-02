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
};
for (const width of [1280, 390]) {
  test(`account feedback ${width}: clear login success, compact identity, dismissible menu and logout`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await context.route('**/account-config.json', (r) => r.fulfill({ json: config }));
    const email = `ui-${randomUUID()}@example.test`,
      password = 'UI-Fixture-Only-394!';
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error) throw created.error;
    try {
      await page.goto('/note');
      await expect(page.locator('.account-avatar')).toHaveAttribute('aria-label', 'Chưa đăng nhập');
      await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
      await page.getByLabel('Email', { exact: true }).fill(email);
      await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
      await page.getByRole('button', { name: 'Hiện mật khẩu', exact: true }).click();
      await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveAttribute('type', 'text');
      await page.getByRole('button', { name: 'Ẩn mật khẩu', exact: true }).click();
      await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
      await expect(page.getByText('✓ Đăng nhập thành công.', { exact: true })).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('');
      await page.getByRole('button', { name: 'Quay lại danh sách', exact: true }).click();
      await expect(page.locator('.account-avatar')).toHaveAttribute(
        'aria-label',
        `Đã đăng nhập: ${email}`,
      );
      await expect(page.locator('.account-avatar')).toHaveClass(/signed-in/);
      await expect(page.locator('.account-details')).not.toBeVisible();
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await expect(page.getByRole('navigation', { name: 'Menu tài khoản' })).toContainText(email);
      await page.screenshot({
        path: `tmp/playwright/account-ux-${test.info().project.name}-${width}-signed-in.png`,
      });
      await page.keyboard.press('Escape');
      await expect(page.getByRole('navigation', { name: 'Menu tài khoản' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeFocused();
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await page.getByRole('heading', { name: 'SideKick', exact: true }).click();
      await expect(page.getByRole('navigation', { name: 'Menu tài khoản' })).toHaveCount(0);
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await page.getByRole('button', { name: 'Tài khoản', exact: true }).click();
      await expect(page.locator('.account-details')).toBeVisible();
      await page.getByRole('button', { name: 'Đóng tài khoản', exact: true }).click();
      await expect(page.locator('.account-details')).not.toBeVisible();
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
      await expect(page.getByText('✓ Đã đăng xuất.', { exact: true })).toBeVisible();
      await expect(page.locator('.account-avatar')).toHaveAttribute('aria-label', 'Chưa đăng nhập');
      await expect(page.getByText(email, { exact: true })).toHaveCount(0);
    } finally {
      await admin.auth.admin.deleteUser(created.data.user!.id);
    }
  });
}
test('registration clearly ends with email instructions, cooldown and return to login without password retention', async ({
  page,
  context,
}) => {
  await context.route('**/account-config.json', (r) => r.fulfill({ json: config }));
  await context.route('**/auth/v1/signup*', (r) =>
    r.fulfill({
      json: { user: { id: randomUUID(), email: 'ui@example.test', identities: [] }, session: null },
    }),
  );
  let resent = 0;
  await context.route('**/auth/v1/resend*', (r) => {
    resent++;
    return r.fulfill({ json: {} });
  });
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveAttribute(
    'autocomplete',
    'new-password',
  );
  await page.getByLabel('Email', { exact: true }).fill('ui@example.test');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Not-A-Real-Password-394!');
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Kiểm tra email để xác minh', exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: `tmp/playwright/account-ux-${test.info().project.name}-email-sent.png`,
  });
  await expect(page.getByRole('button', { name: 'Tạo tài khoản', exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Gửi lại sau \d+ giây/ })).toBeDisabled();
  await page.clock.fastForward(61000);
  await page.getByRole('button', { name: 'Gửi lại email xác minh', exact: true }).click();
  await expect.poll(() => resent).toBe(1);
  await expect(page.getByRole('button', { name: /Gửi lại sau \d+ giây/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Tôi đã xác minh · Đăng nhập', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Đăng nhập SideKick', exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue('ui@example.test');
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveAttribute('type', 'password');
});

test('failed signup stays actionable and retry only shows completion after server accepts it', async ({
  page,
  context,
}) => {
  await context.route('**/account-config.json', (r) => r.fulfill({ json: config }));
  let attempts = 0;
  await context.route('**/auth/v1/signup*', (r) => {
    attempts++;
    return attempts === 1
      ? r.fulfill({
          status: 500,
          json: { code: 'unexpected_failure', msg: 'Error sending confirmation email' },
        })
      : r.fulfill({
          json: {
            user: { id: randomUUID(), email: 'retry@example.test', identities: [] },
            session: null,
          },
        });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await page.getByLabel('Email', { exact: true }).fill('retry@example.test');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('UI-Fixture-Only-394!');
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Kết nối dịch vụ đăng ký');
  await expect(
    page.getByRole('heading', { name: 'Kiểm tra email để xác minh', exact: true }),
  ).toHaveCount(0);
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue('retry@example.test');
  await expect(page.getByRole('button', { name: 'Tạo tài khoản', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Kiểm tra email để xác minh', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('invalid credentials stay in the form, explain minimum password and clear stale errors on edit', async ({
  page,
  context,
}) => {
  await context.route('**/account-config.json', (r) =>
    r.fulfill({ json: { ...config, emailConfirmationRequired: false } }),
  );
  let requests = 0;
  await context.route('**/auth/v1/signup*', (r) => {
    requests++;
    return r.fulfill({ status: 500, json: { code: 'unexpected_failure' } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await page.getByLabel('Email', { exact: true }).fill('ui@example.test');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('123');
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('mật khẩu ít nhất 8 ký tự');
  expect(requests).toBe(0);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Fixture-Password-394!');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByLabel('Email', { exact: true }).fill('not-an-email');
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('email hợp lệ');
  expect(requests).toBe(0);
  await page.getByLabel('Email', { exact: true }).fill('ui@example.test');
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('HTTP 500');
  expect(requests).toBe(1);
});
