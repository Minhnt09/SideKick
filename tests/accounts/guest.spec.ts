import { test, expect, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
const env = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }),
);
if (new URL(env.API_URL).hostname !== '127.0.0.1') throw new Error('Local only');
const admin = createClient(env.API_URL, env.SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const config = {
  enabled: true,
  supabaseUrl: env.API_URL,
  publishableKey: env.PUBLISHABLE_KEY,
  registration: 'private',
  environment: 'local',
  readOnly: false,
};
async function cancel(page: Page) {
  await expect(page.getByRole('dialog', { name: 'Tài khoản SideKick' })).toBeVisible();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Đóng tài khoản' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
}
for (const width of [1280, 390]) {
  test(`guest ${width}: empty shell, explicit menu, cancel focus, every entry resumes only after auth`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await context.route('**/account-config.json', (r) => r.fulfill({ json: config }));
    await page.addInitScript(() => {
      localStorage.setItem('sidekick-draft-signed-out', JSON.stringify({ title: 'LEAK draft' }));
      localStorage.setItem(
        'sidekick-quick-signed-out',
        JSON.stringify({ text: 'LEAK quick', unscheduled: 'LEAK unscheduled' }),
      );
    });
    const email = `guest-${randomUUID()}@example.test`,
      password = 'Guest-Fixture-Only-123!';
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    try {
      await page.goto('/');
      await expect(page.getByRole('heading', { name: 'SideKick', exact: true })).toBeVisible();
      await expect(page.getByRole('dialog')).not.toBeVisible();
      await expect(page.getByText(/LEAK/)).toHaveCount(0);
      await page.getByRole('button', { name: 'Tối', exact: true }).click();
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Đăng ký', exact: true })).toHaveCount(0);
      await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Tiếp tục với Google' })).toHaveCount(0);
      await cancel(page);
      await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeFocused();
      // All forms and quick-entry affordances must gate before they accept content.
      for (const [path, name] of [
        ['/', '+ Thêm việc'],
        ['/chua-xep-lich', '+ Thêm việc'],
        ['/chi-tieu', '+ Thêm khoản chi'],
        ['/note', '+ Ghi chú'],
        ['/', 'Nhập nhanh'],
        ['/chua-xep-lich', 'Thêm nhanh việc chưa xếp lịch'],
      ] as const) {
        await page.goto(path);
        if (name === 'Thêm nhanh việc chưa xếp lịch' && width >= 1024)
          await page.getByText('Việc trong ngày và chưa xếp lịch', { exact: true }).click();
        const trigger = page.getByRole('button', { name, exact: true }).first();
        await trigger.click();
        await cancel(page);
        await expect(trigger).toBeFocused();
      }
      await page.goto('/sao-luu');
      await page.getByRole('button', { name: 'Chọn bản sao', exact: true }).click();
      await cancel(page);
      await page.goto('/');
      const cell = page.getByRole('button', { name: /Thêm việc .* lúc 14:00/ }).first();
      await cell.scrollIntoViewIfNeeded();
      const label = await cell.getAttribute('aria-label');
      await cell.press('Enter');
      await page.getByLabel('Email', { exact: true }).fill(email);
      await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
      await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
      await expect(page.getByLabel('Giờ bắt đầu', { exact: true })).toHaveValue('14:00');
      expect(label).toContain('14:00');
      await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await page.getByRole('button', { name: width >= 1024 ? 'Đóng' : 'Bỏ thay đổi', exact: true }).click();
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Tài khoản', exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
      await expect(page.getByLabel('Tên', { exact: true })).toHaveCount(0);
      await expect(page.getByRole('heading', { name: 'SideKick', exact: true })).toBeVisible();
      await expect(page.getByText(/LEAK/)).toHaveCount(0);
    } finally {
      await admin.auth.admin.deleteUser(data.user!.id);
    }
  });
}
test('public guest menu selects registration mode and OAuth stays closed in unverified private mode', async ({
  page,
  context,
}) => {
  await context.route('**/account-config.json', (r) =>
    r.fulfill({ json: { ...config, registration: 'public' } }),
  );
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Đăng ký SideKick' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tạo tài khoản', exact: true })).toBeVisible();
  await context.route('**/account-config.json', (r) =>
    r.fulfill({ json: { ...config, googleEnabled: true } }),
  );
  await page.reload();
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tiếp tục với Google' })).toHaveCount(0);
});

test('OAuth browser rehearsal: minimal intent survives redirect, resumes once; cancellation removes it', async ({
  page,
  context,
}) => {
  const email = `oauth-browser-${randomUUID()}@example.test`,
    password = 'OAuth-Fixture-Only-123!';
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  const api = createClient(env.API_URL, env.PUBLISHABLE_KEY, { auth: { persistSession: false } });
  try {
    const login = await api.auth.signInWithPassword({ email, password });
    if (login.error) throw login.error;
    await context.route('**/account-config.json', (r) =>
      r.fulfill({ json: { ...config, registration: 'public', googleEnabled: true } }),
    );
    await context.route('**/auth/v1/authorize?**', (r) =>
      r.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<script>location.replace("http://127.0.0.1:43179/?code=browser-fixture-code")</script>',
      }),
    );
    await context.route('**/auth/v1/token?grant_type=pkce', (r) =>
      r.fulfill({ json: login.data.session }),
    );
    await page.goto('/note');
    await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
    await page.getByRole('button', { name: 'Tiếp tục với Google' }).click();
    await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('');
    await expect(page.getByRole('heading', { name: 'Ghi chú', exact: true })).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem('sidekick-account-intent'))).toBeNull();
    await expect.poll(() => new URL(page.url()).search).toBe('');
    await page.reload();
    await expect(page.getByRole('button', { name: '+ Ghi chú', exact: true })).toBeVisible();
    await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('');
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
    await context.route('**/auth/v1/authorize?**', (r) =>
      r.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<script>location.replace("http://127.0.0.1:43179/?error=access_denied&error_description=fixture")</script>',
      }),
    );
    await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
    await page.getByRole('button', { name: 'Tiếp tục với Google' }).click();
    await expect(
      page.getByText('Đăng nhập Google đã hủy hoặc không thành công. Bạn có thể thử lại.').first(),
    ).toBeVisible();
    await expect(page.getByRole('dialog')).not.toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ghi chú', exact: true })).toBeVisible();
    await expect(page.getByLabel('Tên', { exact: true })).toHaveCount(0);
    await expect
      .poll(() => page.evaluate(() => sessionStorage.getItem('sidekick-account-intent')))
      .toBeNull();
    await expect.poll(() => new URL(page.url()).search).toBe('');
    // Proactive menu sign-in restores browsing context without opening an editor.
    await page.getByRole('button', { name: 'Việc có lịch', exact: true }).click();
    await page.getByLabel('Ngày đang chọn', { exact: true }).fill('03/12/2026');
    await context.route('**/auth/v1/authorize?**', (r) =>
      r.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<script>location.replace("http://127.0.0.1:43179/?code=browser-fixture-code")</script>',
      }),
    );
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.getByRole('button', { name: 'Tiếp tục với Google' }).click();
    await expect(page.getByRole('region', { name: 'Lịch kế hoạch' })).toBeVisible();
    await expect(page.getByLabel('Ngày đang chọn', { exact: true })).toHaveValue('03/12/2026');
    await expect(page.getByLabel('Tên', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  } finally {
    await admin.auth.admin.deleteUser(data.user!.id);
  }
});
