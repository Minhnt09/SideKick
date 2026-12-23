import { assertStagingRole } from '../../scripts/staging/role-guard.mjs';
import { expect, type BrowserContext, type Page } from '@playwright/test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
export const projectRef = 'fcnosvzmzwtqlufpbelr';
assertStagingRole(projectRef);
export const apiUrl = `https://${projectRef}.supabase.co`;
export const appUrl = process.env['SIDEKICK_STAGING_APP_URL']!;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
export type Account = { id: string; email: string; password: string; api: SupabaseClient };
function cli(args: string[]) {
  try {
    return JSON.parse(
      execFileSync('npx', ['supabase', ...args], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }),
    );
  } catch {
    throw new Error('Unable to verify staging access; credentials and CLI response omitted');
  }
}
export function stagingKeys() {
  if (readFileSync('supabase/.temp/project-ref', 'utf8').trim() !== projectRef)
    throw new Error('Wrong linked project');
  const result = cli(['projects', 'api-keys', '--remote=' + projectRef, '--reveal', '-o', 'json']);
  const keys = Array.isArray(result) ? result : (result.api_keys ?? result.keys);
  const publishable = keys?.find((k: { type: string }) => k.type === 'publishable')?.api_key;
  const admin =
    keys?.find((k: { name: string }) => k.name === 'service_role')?.api_key ??
    keys?.find((k: { type: string }) => k.type === 'secret')?.api_key;
  if (!publishable?.startsWith('sb_publishable_') || !admin || admin.includes('*'))
    throw new Error('Staging test credentials unavailable');
  return { publishable, admin };
}
export async function grantPreviewAccess(context: BrowserContext) {
  const origin = new URL(appUrl);
  if (
    origin.protocol !== 'https:' ||
    ['sidekick-vn.vercel.app', 'sidekick-theta-eight.vercel.app'].includes(origin.hostname)
  )
    throw new Error('Production/non-HTTPS URL forbidden');
  const file = process.env['SIDEKICK_PREVIEW_COOKIES_FILE'];
  if (file) {
    const cookies = JSON.parse(readFileSync(file, 'utf8'));
    if (cookies.some((c: { domain: string }) => c.domain !== origin.hostname))
      throw new Error('Preview cookie belongs to another host');
    await context.addCookies(cookies);
  }
}
export async function verifyPreview(context: BrowserContext, publishable: string) {
  const root = await context.request.get(appUrl + '/');
  expect(root.status()).toBe(200);
  const csp = root.headers()['content-security-policy'];
  expect(csp).toContain("connect-src 'self' " + apiUrl + ';');
  const response = await context.request.get(appUrl + '/account-config.json');
  expect(response.status()).toBe(200);
  const config = await response.json();
  expect(config.environment).toBe('staging');
  expect(config.registration).toBe('private');
  expect(config.supabaseUrl).toBe(apiUrl);
  expect(config.publishableKey === publishable).toBe(true);
  const settings = await fetch(apiUrl + '/auth/v1/settings', { headers: { apikey: publishable } });
  expect(settings.status).toBe(200);
  expect((await settings.json()).disable_signup).toBe(true);
}
export function fixtureAccounts(keys: { publishable: string; admin: string }) {
  const admin = createClient(apiUrl, keys.admin, options);
  const created: string[] = [];
  return {
    async create(): Promise<Account> {
      const email = `preview-${randomUUID()}@example.test`,
        password = randomBytes(32).toString('base64url');
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (error || !data.user) throw new Error('Cannot create staging fixture account');
      created.push(data.user.id);
      const api = createClient(apiUrl, keys.publishable, options);
      if ((await api.auth.signInWithPassword({ email, password })).error)
        throw new Error('Fixture API sign-in failed');
      return { id: data.user.id, email, password, api };
    },
    async cleanup() {
      for (const id of created) {
        const result = await admin.auth.admin.deleteUser(id);
        expect(!result.error).toBe(true);
      }
    },
  };
}
export async function synced(page: Page) {
  await expect(page.getByLabel('Trạng thái đồng bộ', { exact: true })).toHaveText('Đã đồng bộ', {
    timeout: 45000,
  });
}
export async function login(page: Page, account: Account) {
  await page.goto(appUrl + '/');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Đăng nhập SideKick', exact: true }),
  ).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill(account.email);
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toBeVisible();
  try {
    await page.getByLabel('Mật khẩu', { exact: true }).fill(account.password);
  } catch {
    throw new Error('Cannot fill test account password');
  }
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'SideKick', exact: true })).toBeVisible({
    timeout: 30000,
  });
  await synced(page);
}
export async function accountMenu(page: Page) {
  await page
    .getByRole('region', { name: 'Tài khoản', exact: true })
    .locator('details')
    .first()
    .evaluate((el) => {
      (el as HTMLDetailsElement).open = true;
    });
}
export async function retry(page: Page) {
  await accountMenu(page);
  await page.getByRole('button', { name: 'Thử đồng bộ lại', exact: true }).click();
}
export async function logout(page: Page) {
  await accountMenu(page);
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeVisible();
}
export async function addNote(page: Page, title: string) {
  await page.getByRole('button', { name: 'Note', exact: true }).click();
  await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill(title);
  await page.getByLabel('Nội dung', { exact: true }).fill('Synthetic Preview fixture only');
  await page.getByRole('button', { name: /^(Lưu thay đổi|Thêm việc|Thêm khoản chi|Thêm khoản thu)$/ }).click();
  await expect(
    page
      .getByRole('region', { name: 'Danh sách ghi chú', exact: true })
      .getByRole('region', { name: 'Danh sách', exact: true }),
  ).toContainText(title);
}
export async function snapshot(account: Account) {
  const result = await account.api.rpc('account_snapshot');
  if (result.error) throw new Error('Fixture snapshot failed');
  return result.data;
}
