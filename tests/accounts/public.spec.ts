import { test, expect } from '@playwright/test';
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
  registration: 'public',
  environment: 'local',
  readOnly: false,
};
async function mail(email: string, type: string) {
  let result = '';
  await expect
    .poll(
      async () => {
        const list = await (await fetch(env.MAILPIT_URL + '/api/v1/messages')).json();
        for (const item of list.messages) {
          if (!item.To.some((to: { Address: string }) => to.Address === email)) continue;
          const message = await (
            await fetch(env.MAILPIT_URL + '/api/v1/message/' + item.ID)
          ).json();
          const links = String(message.HTML).match(/http[^"\s<>]+/g) ?? [];
          const found = links
            .map((s) => s.replaceAll('&amp;', '&'))
            .find((s) => new URL(s).searchParams.get('type') === type);
          if (found) {
            result = found;
            return true;
          }
        }
        return false;
      },
      { timeout: 15000 },
    )
    .toBe(true);
  return result;
}
test('public rehearsal: real local confirmation and resend, password recovery on blank browser, reauthentication and delete', async ({
  page,
  context,
  browser,
}) => {
  await page.clock.install();
  const email = `public-${randomUUID()}@example.test`,
    password = 'Fixture-New-Account-098!',
    next = 'Fixture-Changed-Password-324!';
  let userId: string | undefined;
  await context.route('**/account-config.json', (route) => route.fulfill({ json: config }));
  try {
    await page.goto('/');
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Kiểm tra email');
    const users = await admin.auth.admin.listUsers();
    userId = users.data.users.find((u) => u.email === email)?.id;
    expect(userId).toBeTruthy();
    await expect(
      page.getByRole('heading', { name: 'Kiểm tra email để xác minh', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Tôi đã xác minh · Đăng nhập', exact: true }).click();
    await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Đăng nhập thất bại');
    // Wait for server-side resend cooldown, then exercise the actual UI resend path.
    await expect
      .poll(
        async () =>
          Date.now() -
          new Date(users.data.users.find((u) => u.id === userId)!.created_at).getTime(),
      )
      .toBeGreaterThan(2100);
    await page.clock.fastForward(61000);
    await page.getByRole('button', { name: 'Gửi lại email xác minh', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Kiểm tra hộp thư');
    const confirmation = await mail(email, 'email');
    await page.goto(confirmation);
    await page.getByRole('button', { name: 'Xác nhận liên kết email', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'SideKick', exact: true })).toBeVisible();
    await page
      .getByRole('region', { name: 'Tài khoản', exact: true })
      .locator('details')
      .first()
      .evaluate((el) => {
        (el as HTMLDetailsElement).open = true;
      });
    await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByRole('button', { name: 'Quên mật khẩu', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('email khôi phục');
    const recovery = await mail(email, 'recovery');
    const fresh = await browser.newContext();
    await fresh.route('**/account-config.json', (route) => route.fulfill({ json: config }));
    const second = await fresh.newPage();
    await second.goto(recovery);
    await second.getByRole('button', { name: 'Xác nhận liên kết email', exact: true }).click();
    await second.getByLabel('Mật khẩu mới', { exact: true }).fill(next);
    await second.getByRole('button', { name: 'Đặt mật khẩu mới', exact: true }).click();
    await expect(second.getByRole('status')).toContainText('Đã đổi mật khẩu');
    const api = createClient(env.API_URL, env.ANON_KEY, { auth: { persistSession: false } });
    expect((await api.auth.signInWithPassword({ email, password })).error).toBeTruthy();
    expect((await api.auth.signInWithPassword({ email, password: next })).error).toBeNull();
    await second
      .getByRole('region', { name: 'Tài khoản', exact: true })
      .locator('details')
      .first()
      .evaluate((el) => {
        (el as HTMLDetailsElement).open = true;
      });
    await second.getByText('Xóa tài khoản', { exact: true }).click();
    await second.getByLabel('Mật khẩu để xác nhận', { exact: true }).fill(next);
    await second.getByLabel('Tôi xác nhận xóa tài khoản và dữ liệu', { exact: true }).check();
    second.on('dialog', (dialog) => dialog.accept());
    await second.getByRole('button', { name: 'Xóa vĩnh viễn tài khoản', exact: true }).click();
    await expect(second.getByRole('button', { name: 'Menu', exact: true })).toBeVisible();
    await expect(second.getByLabel('Mật khẩu để xác nhận', { exact: true })).toHaveCount(0);
    expect((await api.rpc('account_snapshot')).error).toBeTruthy();
    await fresh.close();
  } finally {
    if (userId) await admin.auth.admin.deleteUser(userId);
  }
});
test('invitation rehearsal: local-only mail accepted in blank browser and password set', async ({
  page,
  context,
}) => {
  const email = `invite-${randomUUID()}@example.test`;
  let id: string | undefined;
  try {
    const invitation = await admin.auth.admin.inviteUserByEmail(email);
    expect(invitation.error).toBeNull();
    id = invitation.data.user?.id;
    const link = await mail(email, 'invite');
    await context.route('**/account-config.json', (route) =>
      route.fulfill({ json: { ...config, registration: 'invite' } }),
    );
    await page.goto(link);
    await expect(page.getByRole('button', { name: 'Tạo tài khoản', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Xác nhận liên kết email', exact: true }).click();
    await page.getByLabel('Mật khẩu mới', { exact: true }).fill('Invited-Fixture-Password-098!');
    await page.getByRole('button', { name: 'Đặt mật khẩu mới', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Đã đổi mật khẩu');
  } finally {
    if (id) await admin.auth.admin.deleteUser(id);
  }
});
