import { editorSubmit } from '../editor-selectors';
import { openSettings, openAccountMenu, openAccountDetails } from '../account-menu';
import { test, expect, type Page, type BrowserContext } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const env = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }),
);
if (new URL(env.API_URL).hostname !== '127.0.0.1') throw new Error('Local test only');
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(env.API_URL, env.SERVICE_ROLE_KEY, options);
const created: string[] = [];
const password = 'Sidekick-Fixture-Only-394!';
const config = {
  enabled: true,
  supabaseUrl: env.API_URL,
  publishableKey: env.PUBLISHABLE_KEY,
  registration: 'private',
  environment: 'local',
  readOnly: false,
};
async function account() {
  const email = `browser-${randomUUID()}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  created.push(data.user.id);
  const api = createClient(env.API_URL, env.ANON_KEY, options);
  const login = await api.auth.signInWithPassword({ email, password });
  if (login.error) throw login.error;
  return { email, id: data.user.id, api };
}
async function configure(context: BrowserContext) {
  await context.route('**/account-config.json', (route) => route.fulfill({ json: config }));
}
async function login(page: Page, email: string) {
  await page.goto('/');
  await openAccountMenu(page);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'SideKick', exact: true })).toBeVisible();
  await synced(page);
}
async function synced(page: Page) {
  await expect(page.getByLabel('Trạng thái đồng bộ', { exact: true })).toHaveText('Đã đồng bộ', {
    timeout: 20000,
  });
}
async function retry(page: Page) {
  await openAccountDetails(page);
  await page.getByRole('button', { name: 'Thử đồng bộ lại' }).click();
}
async function addNote(page: Page, title: string, body = 'Nội dung thử') {
  await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill(title);
  await page.getByLabel('Nội dung', { exact: true }).fill(body);
  await expect(page.locator('.note-saved')).toContainText('Đã lưu');
  await expect(
    page.getByRole('region', { name: 'Danh sách', exact: true }).getByText(title, { exact: true }),
  ).toBeVisible();
}
test.afterEach(async () => {
  for (const id of created.splice(0)) await admin.auth.admin.deleteUser(id);
});
test('v1 import previews counts, restores all groups from empty browser, reimport and export retain IDs', async ({
  page,
  context,
  browser,
}) => {
  const a = await account();
  await configure(context);
  await login(page, a.email);
  await openSettings(page);
  await page.getByRole('button', { name: /Dữ liệu và sao lưu/ }).click();
  const fixture = fileURLToPath(new URL('./fixtures/v1.json', import.meta.url));
  await page.getByLabel('Khôi phục từ tệp', { exact: true }).setInputFiles(fixture);
  await expect(page.getByText('Ghi chú: 1', { exact: true })).toBeVisible();
  const before = await a.api.rpc('account_snapshot');
  expect(before.data.notes).toHaveLength(0);
  await page.getByRole('button', { name: 'Xác nhận nhập vào tài khoản', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Xác nhận nhập vào tài khoản', exact: true }),
  ).toHaveCount(0);
  await synced(page);
  const snapshot = await a.api.rpc('account_snapshot');
  expect(snapshot.error).toBeNull();
  expect(snapshot.data.tasks).toHaveLength(2);
  expect(snapshot.data.expenses).toHaveLength(1);
  expect(snapshot.data.notes).toHaveLength(1);
  await page.getByLabel('Khôi phục từ tệp', { exact: true }).setInputFiles(fixture);
  await expect(
    page.getByText('Bản giống hệt được bỏ qua: 4. ID mới: 0.', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Xác nhận nhập vào tài khoản', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Xác nhận nhập vào tài khoản', exact: true }),
  ).toHaveCount(0);
  await synced(page);
  const fresh = await browser.newContext();
  await configure(fresh);
  const second = await fresh.newPage();
  await login(second, a.email);
  await openSettings(second);
  await second.getByRole('button', { name: /Dữ liệu và sao lưu/ }).click();
  const downloading = second.waitForEvent('download');
  await second.getByRole('button', { name: 'Xuất bản sao', exact: true }).click();
  const download = await downloading;
  const stream = await download.createReadStream();
  const parts = [];
  for await (const part of stream!) parts.push(part);
  const exported = JSON.parse(Buffer.concat(parts).toString());
  expect(exported.tasks.find((r: { id: string }) => r.id === 'legacy-task')).toMatchObject({
    date: '2026-11-30',
    start: 540,
    end: 600,
    title: 'Có lịch',
  });
  expect(
    exported.tasks.find((r: { id: string }) => r.id === 'legacy-unscheduled').date,
  ).toBeUndefined();
  expect(exported.expenses[0]).toMatchObject({ date: '2026-11-30', amount: 45000, text: 'Cơm' });
  expect(exported.notes[0].body).toBe('Nội dung được lưu từ phiên bản trước.');
  for (const table of ['tasks', 'expenses', 'notes'])
    expect(exported[table].map((r: { id: string }) => r.id).sort()).toEqual(
      snapshot.data[table].map((r: { id: string }) => r.id).sort(),
    );
  await second.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await expect(second.getByText('Ghi chú từ bản sao cũ', { exact: true })).toBeVisible();
  await fresh.close();
});
test('forms, quick multi-expense, undo and task revision writes reach server', async ({
  page,
  context,
}) => {
  const a = await account();
  await configure(context);
  await login(page, a.email);
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Form task');
  await page.locator(editorSubmit).click();
  await expect(page.locator('.notice [role=status]')).toContainText('Đã lưu thay đổi');
  await synced(page);
  let remote = await a.api.rpc('account_snapshot');
  expect(remote.data.tasks[0].title).toBe('Form task');
  const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await input.fill('ăn cơm 40k, uống nước 50k');
  await input.press('Enter');
  await expect(input).toHaveValue('');
  await synced(page);
  remote = await a.api.rpc('account_snapshot');
  expect(remote.data.expenses).toHaveLength(2);
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.notice [role=status]')).toContainText('Đã hoàn tác');
  await synced(page);
  remote = await a.api.rpc('account_snapshot');
  expect(remote.data.expenses).toHaveLength(0);
  await addNote(page, 'Note qua form');
  await synced(page);
  remote = await a.api.rpc('account_snapshot');
  expect(remote.data.notes[0].title).toBe('Note qua form');
});
test('lost response retries safely, offline reload retains edits, same browser changes account without leaking drafts', async ({
  page,
  context,
}) => {
  const a = await account(),
    b = await account();
  await configure(context);
  await login(page, a.email);
  let lost = false;
  let loseResponses = true;
  await context.route('**/rest/v1/rpc/apply_command', async (route) => {
    if (loseResponses) {
      lost = true;
      await route.fetch();
      await route.abort('failed');
    } else await route.continue();
  });
  await addNote(page, 'Mất phản hồi');
  await expect(page.getByLabel('Trạng thái đồng bộ', { exact: true })).toContainText(
    'Đã lưu trên máy',
  );
  expect((await a.api.rpc('account_snapshot')).data.notes).toHaveLength(1);
  expect(lost).toBe(true);
  loseResponses = false;
  await retry(page);
  await synced(page);
  expect((await a.api.rpc('account_snapshot')).data.notes).toHaveLength(1);
  await context.unroute('**/rest/v1/rpc/apply_command');
  await context.route('**/rest/v1/**', (route) => route.abort('internetdisconnected'));
  await addNote(page, 'Offline còn nguyên');
  await page.reload();
  await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await expect(page.getByText('Offline còn nguyên', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
  page.on('dialog', (dialog) => dialog.accept());
  // Finish the network retry and menu navigation before starting the 650 ms
  // autosave window. The editor remains available beside account details.
  await retry(page);
  const logout = page.getByRole('button', { name: 'Đăng xuất', exact: true });
  await expect(logout).toBeEnabled();
  await page.getByLabel('Tên', { exact: true }).fill('Nháp riêng của A');
  await expect(page.getByRole('button', { name: 'Mở bản nháp đã giữ' })).toBeEnabled();
  await logout.click();
  await expect(page.locator('.account-avatar')).toHaveAttribute('aria-label', 'Chưa đăng nhập');
  await expect(page.locator('.settings-toggle')).toHaveAttribute('aria-expanded','false');
  await openSettings(page);
  await expect(page.locator('.account-menu-toggle')).toBeVisible();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveCount(0);
  await context.unroute('**/rest/v1/**');
  await login(page, b.email);
  await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await page.locator('.find-trigger').click();
  await expect(page.locator('app-finder dialog')).not.toContainText('Offline còn nguyên');
  await page.locator('.finder-top').getByText('Lịch sử').click();
  await expect(page.locator('app-finder dialog')).toContainText('Chưa có thao tác');
  await page.keyboard.press('Escape');
  await expect(page.getByText('Offline còn nguyên', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Mất phản hồi', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('');
  await retry(page);
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(page.locator('.account-avatar')).toHaveAttribute('aria-label', 'Chưa đăng nhập');
  await login(page, a.email);
  await synced(page);
  await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await expect(page.getByText('Offline còn nguyên', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Nháp riêng của A');
  expect((await a.api.rpc('account_snapshot')).data.notes).toHaveLength(2);
});
test('two devices retain both conflict versions, remote deletion arrives, explicit recreation is possible', async ({
  page,
  context,
  browser,
}) => {
  const a = await account();
  await configure(context);
  await login(page, a.email);
  await addNote(page, 'Chung', 'Gốc');
  await synced(page);
  const other = await browser.newContext();
  await configure(other);
  const second = await other.newPage();
  await login(second, a.email);
  await second.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await page.locator('.note-open').filter({ hasText: 'Chung' }).click();
  await page.clock.install();
  await page.getByLabel('Nội dung', { exact: true }).fill('Bản sửa A');
  await second.locator('.note-open').filter({ hasText: 'Chung' }).click();
  await second.getByLabel('Nội dung', { exact: true }).fill('Bản sửa B');
  await expect(second.locator('.note-saved')).toContainText('Đã lưu');
  await synced(second);
  await page.getByLabel('Nội dung', {exact:true}).press('Control+Enter');
  await openSettings(page);
  await expect(page.getByRole('region', { name: 'Xử lý xung đột' })).toBeVisible();
  await page.getByText('Bản trên máy chủ', { exact: true }).click();
  await expect(page.getByRole('region', { name: 'Xử lý xung đột' })).toContainText('Bản sửa B');
  await page.getByText('Bản sửa trên thiết bị này', { exact: true }).click();
  await expect(page.getByRole('region', { name: 'Xử lý xung đột' })).toContainText('Bản sửa A');
  page.on('dialog', (dialog) => dialog.accept());
  await page
    .getByRole('button', { name: 'Giữ toàn bộ bản sửa trên máy, tạo lại nếu đã xóa' })
    .click();
  await synced(page);
  await retry(second);
  await synced(second);
  await second.getByRole('button', { name: 'Cài đặt', exact: true }).click();
  await second.getByRole('checkbox', { name: 'Chọn ghi chú Chung', exact: true }).check();
  await second.getByRole('button', { name: 'Xóa 1 ghi chú', exact: true }).click();
  await second.getByRole('dialog', { name: 'Xóa 1 ghi chú?' }).getByRole('button', { name: 'Xóa ghi chú', exact: true }).click();
  await expect(second.locator('.notice [role=status]')).toContainText('Đã xóa');
  await synced(second);
  await retry(page);
  await synced(page);
  await expect(
    page
      .getByRole('region', { name: 'Danh sách', exact: true })
      .getByText('Chung', { exact: true }),
  ).toHaveCount(0);
  await other.close();
});
test('account drag changes server schedule only after drop and undo writes a new revision', async ({
  page,
  context,
}) => {
  const a = await account();
  await configure(context);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await login(page, a.email);
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Kéo trên tài khoản');
  await page.getByLabel('Giờ bắt đầu').fill('07:00');
  await page.getByLabel('Giờ kết thúc').fill('09:00');
  await page.locator(editorSubmit).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await synced(page);
  await page.locator('.task-open').scrollIntoViewIfNeeded();
  const box = await page.locator('.task-open').boundingBox();
  if (!box) throw new Error('No draggable task');
  const x = box.x + box.width / 2,
    y = box.y + 12;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + (await page.locator('.hour-line').first().boundingBox())!.height / 4, { steps: 8 });
  await expect(page.locator('.drag-preview')).toContainText('07:15');
  expect((await a.api.rpc('account_snapshot')).data.tasks[0].start).toBe(420);
  await page.mouse.up();
  await expect(page.locator('.task-time')).toHaveText('07:15–09:15');
  await synced(page);
  await expect
    .poll(async () => (await a.api.rpc('account_snapshot')).data.tasks[0].start)
    .toBe(435);
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(page.locator('.task-time')).toHaveText('07:00–09:00');
  await synced(page);
  const remote = (await a.api.rpc('account_snapshot')).data.tasks[0];
  expect(remote.start).toBe(420);
  expect(remote.rev).toBe(3);
});
test('expired API session retains pending batch and resumes after same account login', async ({
  page,
  context,
}) => {
  const a = await account();
  await configure(context);
  await login(page, a.email);
  await context.route('**/rest/v1/**', (route) =>
    route.fulfill({ status: 401, json: { code: 'PGRST303', message: 'JWT expired' } }),
  );
  await addNote(page, 'Giữ qua hết phiên');
  await expect(page.getByLabel('Trạng thái đồng bộ', { exact: true })).toContainText(
    'Cần đăng nhập lại',
  );
  expect((await a.api.rpc('account_snapshot')).data.notes).toHaveLength(0);
  page.on('dialog', (dialog) => dialog.accept());
  await retry(page);
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(page.locator('.account-avatar')).toHaveAttribute('aria-label', 'Chưa đăng nhập');
  await context.unroute('**/rest/v1/**');
  await login(page, a.email);
  await synced(page);
  expect((await a.api.rpc('account_snapshot')).data.notes[0].title).toBe('Giữ qua hết phiên');
});
test('write outage keeps queued edit, read-only still exports, retry recovers', async ({
  page,
  context,
}) => {
  const a = await account();
  await configure(context);
  await login(page, a.email);
  await context.route('**/rest/v1/rpc/apply_command', (route) =>
    route.fulfill({ status: 500, json: { code: '55000', message: 'read_only' } }),
  );
  await addNote(page, 'Bản chờ khi chỉ đọc');
  await expect(page.getByLabel('Trạng thái đồng bộ', { exact: true })).toContainText('Chỉ đọc');
  await openSettings(page);
  await page.getByRole('button', { name: /Dữ liệu và sao lưu/ }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Xuất bản sao', exact: true }).click();
  const download = await downloading;
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream!) chunks.push(chunk);
  const backup = JSON.parse(Buffer.concat(chunks).toString());
  expect(backup.notes[0].title).toBe('Bản chờ khi chỉ đọc');
  expect((await a.api.rpc('account_snapshot')).data.notes).toHaveLength(0);
  await context.unroute('**/rest/v1/rpc/apply_command');
  await retry(page);
  await synced(page);
  expect((await a.api.rpc('account_snapshot')).data.notes[0].title).toBe('Bản chờ khi chỉ đọc');
});
test('account draft resumes on the right screen after reload and navigation from another route', async ({
  page,
  context,
}) => {
  const a = await account();
  await configure(context);
  await login(page, a.email);
  await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await page.getByRole('button', { name: '+ Ghi chú', exact: true }).click();
  await page.clock.install();
  await page.getByLabel('Tên', { exact: true }).fill('Nháp cần khôi phục');
  await page.getByLabel('Nội dung', { exact: true }).fill('Chưa gửi lên máy chủ');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'SideKick', exact: true })).toBeVisible();
  await openAccountDetails(page);
  await page.getByRole('button', { name: 'Mở bản nháp đã giữ', exact: true }).click();
  await expect(page).toHaveURL(/\/note$/);
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Nháp cần khôi phục');
  await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('Chưa gửi lên máy chủ');
  expect((await a.api.rpc('account_snapshot')).data.notes).toHaveLength(0);
  await expect(page.locator('.note-saved')).toContainText('Đã lưu');
  await synced(page);
  await openAccountDetails(page);
  await expect(
    page.getByRole('button', { name: 'Mở bản nháp đã giữ', exact: true }),
  ).toBeDisabled();
});

test('late backup read from A is discarded after switching to B in the same document', async ({
  page,
  context,
}) => {
  await configure(context);
  const a = await account(),
    b = await account();
  await login(page, a.email);
  await openSettings(page);
  await page.getByRole('button', { name: /Dữ liệu và sao lưu/ }).click();
  await page.evaluate(() => {
    const original = File.prototype.text;
    File.prototype.text = async function () {
      await new Promise<void>((resolve) => Object.assign(window, { releaseSidekickRead: resolve }));
      return original.call(this);
    };
  });
  await page
    .getByLabel('Khôi phục từ tệp', { exact: true })
    .setInputFiles(fileURLToPath(new URL('./fixtures/v1.json', import.meta.url)));
  await expect
    .poll(() =>
      page.evaluate(
        () => typeof (window as unknown as { releaseSidekickRead?: unknown }).releaseSidekickRead,
      ),
    )
    .toBe('function');
  await openAccountMenu(page);
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(page.locator('.account-avatar')).toHaveAttribute('aria-label', 'Chưa đăng nhập');
  await expect(page.locator('.settings-toggle')).toHaveAttribute('aria-expanded', 'false');
  await openAccountMenu(page);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue('');
  await page.getByLabel('Email', { exact: true }).fill(b.email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await synced(page);
  await page.evaluate(() =>
    (window as unknown as { releaseSidekickRead: () => void }).releaseSidekickRead(),
  );
  await expect(page.getByRole('button', { name: 'Xuất bản sao', exact: true })).toBeEnabled();
  await expect(
    page.getByRole('heading', { name: 'Xác nhận nhập vào tài khoản', exact: true }),
  ).toHaveCount(0);
  expect((await b.api.rpc('account_snapshot')).data.tasks).toHaveLength(0);
});

test('Shortcuts inbox accepts signed amounts, confirms once and undoes across sync', async ({page,context})=>{
 const a=await account();
 await configure(context);
 await login(page,a.email);
 const receiver=createClient(env.API_URL,env.ANON_KEY,options);
 const {data:device_key,error}=await a.api.rpc('capture_pair',{bank_code:'VCB',disconnect:false});
 expect(error).toBeNull();
 const local_time=new Date(Date.now()+7*3600000).toISOString().slice(0,19);
 const movement={device_key,signed_vnd:'+215000',local_time};
 expect((await receiver.rpc('capture_receive',movement)).data).toBe(true);
 await page.goto('/chi-tieu');
 await page.getByRole('button',{name:/Hộp thư\s*1/}).click();
 const dialog=page.getByRole('dialog', { name: /^(Nhập|Duyệt) giao dịch$/ });
 await dialog.getByText('Thiếu giao dịch từ ngân hàng?').click();
 await expect(dialog.getByText(/Máy chủ nhận giao dịch gần nhất/)).toBeVisible();
 await dialog.getByRole('button',{name:'Duyệt',exact:true}).click();
 await expect(dialog.locator('.review-amount')).toContainText('215.000');
 await dialog.getByRole('button',{name:'Ghi khoản thu'}).click();
 const rows=async()=> (await a.api.rpc('account_snapshot_v2')).data.incomes;
 await expect.poll(rows).toHaveLength(1);
 page.once('dialog',d=>d.accept());
 await dialog.getByRole('button',{name:'Hoàn tác giao dịch'}).click();
 await expect.poll(rows).toHaveLength(0);
 await expect(dialog.getByText(/Đã hoàn tác/)).toBeVisible();
});

test('iPhone pairing QR, fallback code and cancellation keep the inbox clean',async({page,context})=>{
 const a=await account();
 await configure(context);
 await login(page,a.email);
 await page.setViewportSize({width:1280,height:850});
 await page.goto('/chi-tieu?shortcut=1');
 const dialog=page.getByRole('dialog', { name: /^(Nhập|Duyệt) giao dịch$/ });
 await dialog.getByText('Mở trên iPhone bằng mã QR').click();
 await expect(dialog.locator('img')).toHaveAttribute('src',/^data:image/);
 await page.setViewportSize({width:320,height:720});
 await expect(dialog.getByRole('link',{name:/Tải SideKick Auto/})).toHaveAttribute('href',/SideKick-Auto.shortcut$/);
 await dialog.getByText(/Ghép nối SideKick Auto/).click();
 await dialog.getByRole('button',{name:'Tạo mã ghép nối'}).click();
 await expect(dialog.getByRole('button',{name:'Sao chép mã dự phòng'})).toBeVisible();
 await expect(dialog.getByRole('button',{name:'Kết nối với SideKick'})).toBeVisible();
 expect(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBeTruthy();
 await dialog.getByText('Hủy mã chờ').click();
 await expect(dialog.getByText(/Đã hủy mã chờ/)).toBeVisible();
 await expect.poll(async()=> (await a.api.rpc('capture_status')).data).toEqual({});
 await dialog.getByRole('combobox').selectOption('VCB');
 await dialog.locator('summary').filter({hasText:'Thiết lập nâng cao'}).click();
 await expect(dialog.getByRole('button',{name:'Tạo khóa',exact:true})).toBeVisible();
});

test('bank notice opens the inbox from Calendar, refreshes and clears after approval', async ({ page, context }) => {
  const a = await account();
  await configure(context);
  await login(page, a.email);
  await page.setViewportSize({ width: 390, height: 844 });
  const settings = page.getByRole('button', { name: 'Cài đặt', exact: true });
  if ((await settings.getAttribute('aria-expanded')) === 'true') await settings.click();
  const notice = page.locator('.bank-notice');
  await expect(notice).toHaveCount(0);
  const receiver = createClient(env.API_URL, env.ANON_KEY, options);
  const { data: device_key, error } = await a.api.rpc('capture_pair', { bank_code: 'MB', disconnect: false });
  expect(error).toBeNull();
  const local_time = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 19);
  const send = (signed_vnd: string) => receiver.rpc('capture_receive', { device_key, signed_vnd, local_time });
  expect((await send('-215000')).data).toBe(true);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(notice).toContainText('1 giao dịch ngân hàng chờ duyệt');
  await expect(notice).not.toContainText('215');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await notice.click();
  const dialog = page.getByRole('dialog', { name: /^(Nhập|Duyệt) giao dịch$/ });
  await dialog.getByRole('button', { name: 'Duyệt', exact: true }).click();
  await expect(dialog.locator('.review-amount')).toContainText('215.000');
  await dialog.getByRole('button', { name: 'Ghi khoản chi' }).click();
  await expect(dialog.getByRole('button', { name: 'Hoàn tác giao dịch' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Đóng nhập giao dịch' }).click();
  await expect(notice).toHaveCount(0);
  await expect(page.locator('.calendar')).toBeVisible();
  const expenses = (await a.api.rpc('account_snapshot_v2')).data.expenses;
  expect(expenses).toHaveLength(1);
  expect(expenses[0].amount).toBe(215000);
  expect((await send('-30000')).data).toBe(true);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(notice).toBeVisible();
  await openAccountMenu(page);
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(page.locator('.account-avatar')).toHaveAttribute('aria-label', 'Chưa đăng nhập');
  await expect(notice).toHaveCount(0);
  const b = await account();
  await login(page, b.email);
  await expect(notice).toHaveCount(0);
});

test('private push opt-in, reopen inbox, disable and revoke on logout', async ({page, context}) => {
  const a = await account();
  await configure(context);
  await login(page, a.email);
  const device = {
    endpoint: 'https://web.push.apple.com/' + randomUUID(),
    keys: {p256dh:'B'+'a'.repeat(86), auth:'b'.repeat(22)},
  };
  await page.addInitScript((device) => {
    let subscribed=false;
    const sub={endpoint:device.endpoint,toJSON:()=>device,unsubscribe:async()=>{subscribed=false;return true;}};
    Object.defineProperty(window,'PushManager',{value:class {},configurable:true});
    Object.defineProperty(window,'Notification',{value:{permission:'default',requestPermission:async()=>'granted'},configurable:true});
    Object.defineProperty(navigator.serviceWorker,'getRegistration',{value:async()=>({
      active:true,pushManager:{
        getSubscription:async()=>subscribed?sub:null,
        subscribe:async()=>{subscribed=true;return sub;},
      },
    })});
  },device);
  await page.goto('/chi-tieu?inbox=1');
  const dialog=page.getByRole('dialog', { name: /^(Nhập|Duyệt) giao dịch$/ });
  const enable=dialog.getByRole('button',{name:'Bật thông báo'});
  const disable=dialog.getByRole('button',{name:'Tắt thông báo'});
  await enable.click({timeout:10000});
  await expect(disable).toBeVisible();
  const sendTest=dialog.getByRole('button',{name:'Gửi thông báo thử'});
  await page.route('**/rpc/schedule_push_test',route=>{
    expect(route.request().postDataJSON()).toEqual({endpoint_url:device.endpoint});
    return route.fulfill({json:true});
  });
  await sendTest.click();
  await expect(dialog.getByText(/Đã hẹn gửi sau 30 giây/)).toBeVisible();
  await expect(sendTest).toBeDisabled();
  const check=dialog.locator('.push-check');
  await check.locator('summary').click();
  await expect(check).toContainText('Chưa có lượt gửi');
  await expect(check).toContainText('Máy chủ đã liên kết');
  let stage='queued';
  let confirmed=false;
  await page.route('**/rpc/push_diagnostics',route=>route.fulfill({json:[
    {kind:'test',provider:'Apple',stage,updated:new Date().toISOString(),
      sent:new Date().toISOString(),...(confirmed?{received:new Date().toISOString(),confirmed:new Date().toISOString(),latencyMs:625}:{})}
  ]}));
  const refresh=check.getByRole('button',{name:'Kiểm tra lại'});
  await refresh.click();
  await expect(check).toContainText('đang chờ kết quả');
  stage='accepted';
  await expect(check).toContainText('Dịch vụ đẩy đã chấp nhận',{timeout:10000});
  await expect(check).toContainText('chưa có nghĩa là điện thoại đã hiển thị');
  await expect(check).toContainText('Chưa có xác nhận từ thiết bị');
  confirmed=true;
  await refresh.click();
  await expect(check).toContainText('Thiết bị đã nhận');
  await expect(check).toContainText('625 ms');
  confirmed=false;
  stage='expired';
  await refresh.click();
  await expect(check).toContainText('Đăng ký đã hết hạn');
  await check.locator('summary').click();
  const status=async()=> (await a.api.rpc('bank_push_device',{action:'status',device})).data;
  // The API fixture has its own session, even for the same user.
  expect(await status()).toBe(false);
  expect((await a.api.rpc('bank_push_targets',{item:randomUUID()})).error).toBeTruthy();
  await dialog.getByRole('button',{name:'Đóng nhập giao dịch'}).click();
  await page.getByRole('button',{name:/^Hộp thư/}).click();
  await disable.click({timeout:10000});
  await expect(enable).toBeVisible();
  await enable.click();
  await expect(disable).toBeVisible();
  await dialog.getByRole('button',{name:'Đóng nhập giao dịch'}).click();
  await openAccountMenu(page);
  await page.getByRole('button',{name:'Đăng xuất',exact:true}).click();
  await expect(page.locator('.account-avatar')).toHaveAttribute('aria-label','Chưa đăng nhập');
  const other=await account();
  const claim=async()=> (await other.api.rpc('bank_push_device',{action:'enable',device})).data;
  await expect.poll(claim).toBe(true);
});
test('finder reopens a synced note by body and undoes creation across reload', async ({ page, context }) => {
  const a = await account();
  await configure(context);
  await login(page, a.email);
  await addNote(page, 'Ghi chú riêng', 'Địa điểm họp');
  await synced(page);
  await page.reload();
  await synced(page);
  await page.getByRole('button', { name: 'Việc có lịch', exact: true }).click();
  await page.locator('.find-trigger').click();
  const dialog = page.locator('app-finder dialog');
  await dialog.getByRole('searchbox').fill('dia diem');
  await dialog.locator('.result').click();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Ghi chú riêng');
  await page.locator('.find-trigger').click();
  await dialog.getByText('Lịch sử', { exact: true }).click();
  await dialog.locator('.result').filter({ hasText: 'Ghi chú riêng' }).first().click();
  await dialog.getByText('Xác nhận hoàn tác').click();
  await expect(dialog).toBeHidden();
  await expect.poll(async () => (await a.api.rpc('account_snapshot')).data.notes.length).toBe(0);
});

test('trash restores the same record on a second device, hides other accounts and rejects stale restores', async ({page, context, browser}) => {
  const a = await account();
  const b = await account();
  await configure(context);
  await login(page, a.email);
  await addNote(page, 'Khôi phục liên thiết bị', 'Nội dung gốc');
  await synced(page);
  const snapshot = async () => (await a.api.rpc('account_snapshot_v2')).data.notes;
  const [note] = await snapshot();
  const deletion = await a.api.rpc('apply_command_v2', {
    command_id: randomUUID(),
    changes: [{table:'notes',id:note.id,expectedRev:note.rev,after:null}],
  });
  expect(deletion.error).toBeNull();
  const [entry] = (await a.api.rpc('trash_list')).data;
  expect((await b.api.rpc('trash_list')).data).toEqual([]);
  expect((await b.api.rpc('trash_restore',{item:entry.token})).data).toBe(false);
  const other=await browser.newContext({viewport:{width:390,height:844}});
  try {
    await configure(other);
    const second=await other.newPage();
    await login(second,a.email);
    await second.locator('.find-trigger').click();
    const dialog=second.locator('app-finder dialog');
    await dialog.getByRole('button',{name:'Thùng rác'}).click();
    await dialog.locator('.result').filter({hasText:note.title}).click();
    await expect(dialog).toContainText('Nội dung gốc');
    await expect(dialog).toContainText('Hết hạn');
    await dialog.getByRole('button',{name:'Khôi phục',exact:true}).click();
    await expect(dialog).toContainText('Đã khôi phục trên máy chủ');
    expect((await a.api.rpc('trash_restore',{item:entry.token})).data).toBe(false);
    expect(await snapshot()).toEqual([expect.objectContaining({id:note.id,rev:note.rev+1,body:note.body})]);
    await page.reload();
    await synced(page);
    await page.locator('.find-trigger').click();
    await expect(page.locator('app-finder .result')).toContainText(note.title);
    await page.locator('app-finder').getByText('Thùng rác',{exact:true}).click();
    await expect(page.locator('app-finder dialog')).toContainText('Thùng rác trống');
  } finally {await other.close();}
});

test('receipt and notification race creates one review and one expense, with independent keys', async ({page,context}) => {
  const a=await account();
  await configure(context);
  await login(page,a.email);
  const phone=createClient(env.API_URL,env.ANON_KEY,options);
  const bank=(await a.api.rpc('capture_pair',{bank_code:'MB',disconnect:false})).data;
  const bank_code='BILL';
  const pair_code=(await a.api.rpc('capture_start',{bank_code})).data;
  const device_key=(await phone.rpc('capture_exchange',{bank_code,pair_code})).data;
  expect((await phone.rpc('capture_verify',{bank_code,device_key})).data).toBe(true);
  const local_time=new Date(Date.now()+7*3600000).toISOString().slice(0,19);
  const receipt_time=local_time.slice(0,10).split('-').reverse().join('/')+' '+local_time.slice(11);
  const payload={device_key,bank_code:'MB',receipt_time,amount_vnd:'85000',memo:'Ăn trưa'};
  const [first,second]=await Promise.all([
    phone.rpc('capture_receipt',payload),
    phone.rpc('capture_receive',{device_key:bank,signed_vnd:'-85000',local_time}),
  ]);
  expect([1,2]).toContain(first.data);
  expect(second.data).toBe(true);
  expect((await phone.rpc('capture_receipt',payload)).data).toBe(2);
  const expenses=async()=> (await a.api.rpc('account_snapshot_v2')).data.expenses;
  expect(await expenses()).toHaveLength(0);
  await page.goto('/chi-tieu');
  await page.getByRole('button',{name:/Hộp thư\s*1/}).click();
  const dialog=page.getByRole('dialog', { name: /^(Nhập|Duyệt) giao dịch$/ });
  await expect(dialog.getByText('Biên lai',{exact:true})).toBeVisible();
  await dialog.getByText('Chia sẻ biên lai từ iPhone').click();
  await expect(dialog.getByRole('link',{name:/Tải SideKick Receipt/})).toHaveAttribute('href','/SideKick-Receipt.shortcut');
  await expect(dialog.getByText('Tạo mã ghép nối',{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Hộp thư',exact:true}).click();
  await dialog.getByRole('button',{name:'Duyệt',exact:true}).click();
  await expect(dialog.locator('input[name=text]')).toHaveValue('Ăn trưa');
  await dialog.getByRole('button',{name:'Ghi khoản chi'}).click();
  await expect.poll(expenses).toHaveLength(1);
  expect((await phone.rpc('capture_receipt',payload)).data).toBe(2);
  expect((await a.api.rpc('capture_list')).data.items).toHaveLength(1);
  expect(await expenses()).toMatchObject([{amount:85000,text:'Ăn trưa'}]);
});

test('TCB Smart suggests once, requires review and supports undo',async ({page, context})=>{
  const a=await account();
  await configure(context);
  await login(page,a.email);
  const phone=createClient(env.API_URL,env.ANON_KEY,options);
  const bank_code='SMART';
  const pair_code=(await a.api.rpc('capture_start',{bank_code})).data;
  const device_key=(await phone.rpc('capture_exchange',{bank_code,pair_code})).data;
  expect((await phone.rpc('capture_verify',{bank_code,device_key})).data).toBe(true);
  const local_time=new Date(Date.now()+7*3600000).toISOString().slice(0,19);
  const send=(signed_vnd:string,hint:string)=>phone.rpc('capture_tcb',{device_key,signed_vnd,local_time,hint});
  const results=await Promise.all([send('-55000','grabfood'),send('-55000','grabfood')]);
  expect(results.map(r=>r.data)).toEqual([true,true]);
  expect((await send('-65000','unknown')).data).toBe(true);
  const rows=async()=> (await a.api.rpc('account_snapshot_v2')).data.expenses;
  expect(await rows()).toHaveLength(0);
  await page.goto('/chi-tieu?inbox=1');
  const dialog=page.getByRole('dialog', { name: /^(Nhập|Duyệt) giao dịch$/ });
  await expect(dialog).toContainText('Gợi ý · GrabFood');
  await expect(dialog).toContainText('Chưa xác định được mục đích chi');
  await dialog.locator('article').filter({ hasText: 'GrabFood' }).getByText('Duyệt',{exact:true}).click();
  await dialog.getByRole('button',{name:'Ghi khoản chi'}).click();
  await expect.poll(rows).toMatchObject([{amount:55000,category:'food',text:'GrabFood'}]);
  page.once('dialog',d=>d.accept());
  await dialog.getByRole('button',{name:'Hoàn tác giao dịch'}).click();
  await expect.poll(rows).toHaveLength(0);
  await expect(dialog).toContainText('Đã hoàn tác');
  await dialog.getByRole('button',{name:'Phím tắt',exact:true}).click();
  await dialog.getByLabel('Phím tắt kết nối').selectOption('SMART');
  await expect(dialog.getByRole('link',{name:/Tải SideKick TCB Smart/})).toHaveAttribute('href','/SideKick-TCB-Smart.shortcut');
});

test('MB Smart isolates diagnostics and holds a debit for its TCB counterpart',async ({page,context})=>{
  const a=await account();
  await configure(context);
  await login(page,a.email);
  const phone=createClient(env.API_URL,env.ANON_KEY,options);
  const pair=async(bank_code:string)=>{
    const pair_code=(await a.api.rpc('capture_start',{bank_code})).data;
    const device_key=(await phone.rpc('capture_exchange',{bank_code,pair_code})).data;
    expect((await phone.rpc('capture_verify',{bank_code,device_key})).data).toBe(true);
    return device_key;
  };
  const mb=await pair('MBSMART');
  const tcb=await pair('SMART');
  const local_time=new Date(Date.now()+7*3600000).toISOString().slice(0,19);
  const send=async(device_key:string,signed_vnd:string,hint:string)=>{
    expect((await phone.rpc('capture_tcb',{device_key,signed_vnd,local_time,hint})).data).toBe(true);
  };
  await send(mb,'-37000','v2:grabfood');
  await send(tcb,'+37000','v2:unknown');
  await send(mb,'0','v2:missing');
  expect((await a.api.rpc('account_snapshot_v2')).data.expenses).toHaveLength(0);
  await page.goto('/chi-tieu?inbox=1');
  const dialog=page.getByRole('dialog', { name: /^(Nhập|Duyệt) giao dịch$/ });
  await expect(dialog).toContainText('Có thể là chuyển nội bộ');
  await dialog.getByRole('button',{name:'Phím tắt',exact:true}).click();
  await dialog.getByLabel('Phím tắt kết nối').selectOption('MBSMART');
  await expect(dialog.getByRole('link',{name:/Tải SideKick MB Smart/})).toHaveAttribute('href','/SideKick-MB-Smart.shortcut');
  await expect(dialog).toContainText('Không nhận ra số tiền và chiều giao dịch');
});

test('Note trash restores and permanently removes only deleted notes',async({page,context})=>{
 const a=await account();
 await configure(context);
 await login(page,a.email);
 await addNote(page,'Ghi chú trong thùng rác');
 await synced(page);
 const bin=page.getByRole('dialog',{name:'Thùng rác ghi chú'});
 for(const action of ['Khôi phục','Xóa hẳn']){
   await page.locator('.note-select-checkbox input').check();
   await page.getByRole('button',{name:'Xóa 1 ghi chú',exact:true}).click();
   await page.getByRole('button',{name:'Xóa ghi chú',exact:true}).click();
   await expect(page.locator('.note-row')).toHaveCount(0);
   await page.locator('.open-trash').click();
   await bin.locator('.bin-list button').click();
   if(action==='Xóa hẳn')page.once('dialog',d=>d.accept());
   await bin.getByText(action,{exact:true}).click();
   await expect(bin).toContainText('Thùng rác trống');
   await bin.getByLabel('Đóng thùng rác').click();
   await expect(page.locator('.note-row')).toHaveCount(action==='Khôi phục'?1:0);
   expect((await a.api.rpc('trash_list')).data).toEqual([]);
 }
});
