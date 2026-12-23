import { test, expect, type Page } from '@playwright/test';
test.use({ serviceWorkers: 'block' });

const account = '11111111-2222-4333-8444-555555555555';
const review = '11111111-2222-4333-8444-666666666666';
const config = {
  enabled: true,
  registration: 'public',
  deviceWorkspace: true,
  reviewAuto: true,
  apiProxy: true,
  supabaseUrl: 'https://review.invalid',
  publishableKey: 'sb_publishable_fixture',
  environment: 'local',
  readOnly: false,
};
async function session(page: Page) {
  await page.evaluate((id) => {
    localStorage.setItem(
      'sidekick-auth-review.invalid',
      JSON.stringify({
        user: { id, email: 'review@example.invalid' },
        access_token: 'fixture',
        refresh_token: 'fixture',
        expires_at: Date.now() / 1000 + 3600,
      }),
    );
  }, account);
}
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/account-config.json', (r) => r.fulfill({ json: config }));
  await page.route('**/api/supabase/**', (r) => {
    const rpc = r.request().url().split('/').pop();
    if (rpc === 'capture_list')
      return r.fulfill({
        json: {
          banks: ['AUTO'],
          items: [
            {
              id: account,
              bank: 'TCB',
              amount: 85000,
              time: '2026-12-17T12:10:00',
              state: 'pending',
            },
            {
              id: review,
              bank: 'MB',
              amount: -65000,
              time: '2026-12-17T12:11:00',
              state: 'pending',
            },
          ],
        },
      });
    if (rpc === 'account_snapshot_v2' || rpc === 'account_sync_state')
      return r.fulfill({
        json: {
          tasks: [],
          notes: [],
          expenses: [],
          incomes: [],
          monthlyBudgets: [],
          versions: [],
          cursor: '0',
        },
      });
    return r.fulfill({ json: [] });
  });
});
test('device data persists, stays separate and is previewed before account import', async ({
  page,
}) => {
  const writes: string[] = [];
  page.on('request', (r) => {
    if (/apply_command|capture_decide/.test(r.url())) writes.push(r.url());
  });
  await page.goto('/chi-tieu');
  await page.getByRole('button', { name: /Quét ảnh & dán chữ/ }).click();
  await page.getByRole('button', { name: 'Văn bản', exact: true }).click();
  await page.getByLabel('Thông báo ngân hàng').fill('GD -85,000 VND HIGHLANDS');
  await page.getByRole('button', { name: 'Nhận diện văn bản' }).click();
  await page.getByRole('button', { name: 'Lưu giao dịch' }).click();
  await expect(page.locator('.stats')).toContainText('85.000');
  await page.reload();
  await expect(page.locator('.stats')).toContainText('85.000');
  await page.getByRole('button', { name: 'Hộp thư', exact: true }).click();
  await page.getByRole('button', { name: 'Đăng nhập để kết nối' }).click();
  await expect(page.getByRole('dialog', { name: 'Tài khoản SideKick' })).toBeVisible();
  await session(page);
  await page.goto('/sao-luu');
  await page.getByText('Xem trước dữ liệu trên thiết bị').click();
  await expect(page.getByText('Khoản chi: 1')).toBeVisible();
  await expect(page.getByText(/ID mới: 1/)).toBeVisible();
  expect(writes).toEqual([]);
  await page.evaluate(() => localStorage.removeItem('sidekick-auth-review.invalid'));
  await page.goto('/chi-tieu');
  await expect(page.locator('.stats')).toContainText('85.000');
});
test('push opens the matching pending item and requires explicit approval', async ({ page }) => {
  const decisions: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('capture_decide')) decisions.push(r.url());
  });
  await page.goto('/');
  await expect(page.locator('h1')).toBeVisible();
  await session(page);
  await page.goto('/chi-tieu?inbox=1#review=' + review);
  await expect(page.locator('.review-amount')).toContainText('65.000');
  await expect(page.locator('.review-amount')).toContainText('17/12/2026');
  await expect(page.locator('.capture-panel nav button[aria-pressed=true]')).toHaveText('Hộp thư');
  await expect(page.getByRole('button', { name: 'Ghi khoản chi' })).toBeEnabled();
  await expect(page.locator('.stats')).not.toContainText('65.000');
  await page.getByRole('button', { name: 'Để sau' }).click();
  await expect(page.locator('.review-amount')).toHaveCount(0);
  await page.locator('.capture-panel nav').getByText('Nhập', { exact: true }).click();
  await expect(page.locator('.scan-method')).toBeVisible();
  await expect(page.locator('.capture-panel form')).toHaveCount(0);
  expect(decisions).toEqual([]);
});
test('signed shortcut and local bank samples', async ({ page }) => {
  await page.goto('/chi-tieu');
  await session(page);
  await page.goto('/chi-tieu?shortcut=1');
  await expect(page.locator('a[href="/SideKick-Auto.shortcut"]')).toBeVisible();
  await expect(page.getByText('Kiểm tra khóa Auto')).toBeVisible();
  await page.getByText('Thử 3 ngân hàng tại chỗ').click();
  await expect(page.getByRole('button', { name: /Sao chép mẫu (MB|VCB|Techcombank)/ })).toHaveCount(
    3,
  );
});

test('cài đặt mở đúng kết nối ngân hàng từ ngoài trang chi tiêu', async ({page}) => {
  await page.goto('/');
  await expect(page.locator('h1')).toBeVisible();
  await session(page);
  await page.goto('/sao-luu');
  await page.getByRole('button', {name:'Cài đặt', exact:true}).click();
  await page.locator('.settings-link').filter({hasText:'Kết nối ngân hàng'}).click();
  await expect(page.locator('dialog[open] a[href="/SideKick-Auto.shortcut"]')).toBeVisible();
});

test('duyệt khoản thu giữ riêng bản nháp nhập từ văn bản', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toBeVisible();
  await session(page);
  await page.goto('/chi-tieu');
  await page.getByRole('button', { name: /Quét ảnh & dán chữ/ }).click();
  const panel = page.locator('dialog.capture-panel');
  await panel.getByText('Văn bản', { exact: true }).click();
  await panel.getByLabel('Thông báo ngân hàng').fill('GD -30,000 VND HIGHLANDS');
  await panel.getByText('Nhận diện văn bản', { exact: true }).click();
  await expect(panel.getByLabel('Số tiền VND')).toHaveValue('30.000');
  await panel.locator('nav').getByText('Hộp thư').click();
  await panel.locator('article').filter({ hasText: 'TCB' }).getByText('Duyệt', {exact:true}).click();
  await expect(panel.locator('.review-amount')).toContainText('85.000');
  const request = page.waitForRequest(r => r.url().endsWith('/capture_decide'));
  await panel.getByRole('button', { name: 'Ghi khoản thu' }).click();
  expect((await request).postDataJSON()).toMatchObject({ item_id: account, decision: 'save' });
  await expect(panel.locator('.review-amount')).toHaveCount(0);
  await panel.locator('nav').getByText('Nhập', { exact: true }).click();
  await expect(panel.getByLabel('Số tiền VND')).toHaveValue('30.000');
});
