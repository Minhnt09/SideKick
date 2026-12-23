import { editorSubmit } from '../editor-selectors';
import { test, expect, type Page } from '@playwright/test';

async function savedNote(page: Page) {
  await page.goto('/note');
  await page.getByLabel('Tên', { exact: true }).fill('Ghi chú đã lưu');
  await page.getByLabel('Nội dung', { exact: true }).fill('Nội dung cũ');
  await page.getByRole('button', { name: 'Lưu ngay', exact: true }).click();
  await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
}
async function savedBodies(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const request = indexedDB.open('lich-ai');
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<string[]>((resolve, reject) => {
        const query = db.transaction('notes').objectStore('notes').getAll();
        query.onsuccess = () => resolve(query.result.map(row => row.body));
        query.onerror = () => reject(query.error);
      });
    } finally { db.close(); }
  });
}

test('editing another task preserves the draft until an explicit choice; save keeps both records', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Việc có sẵn');
  await page.getByLabel('Giờ bắt đầu').fill('07:00');
  await page.getByLabel('Giờ kết thúc').fill('08:00');
  await page.locator(editorSubmit).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Bản nháp quan trọng');
  await page.locator('.calendar-task .task-open').click();
  await page.getByRole('dialog', { name: 'Chi tiết việc' }).getByRole('button', { name: 'Sửa', exact: true }).click();
  const guard = page.getByRole('dialog', { name: 'Thay đổi chưa lưu' });
  await expect(guard).toBeVisible();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp quan trọng');
  expect(await page.evaluate(() => localStorage.getItem('sidekick-draft-local'))).toContain('Bản nháp quan trọng');
  await guard.getByRole('button', { name: 'Tiếp tục sửa', exact: true }).click();
  await page.locator('.calendar-task .task-open').click();
  await page.getByRole('dialog', { name: 'Chi tiết việc' }).getByRole('button', { name: 'Sửa', exact: true }).click();
  await guard.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Việc có sẵn');
  await expect(page.locator('.calendar-task')).toHaveCount(2);
  await page.reload();
  await expect(page.locator('.calendar-task')).toHaveCount(2);
});

test('scheduling a different record does not mutate a draft before confirming discard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/chua-xep-lich');
  await page.getByLabel('Tên việc mới').fill('Chưa có lịch');
  await page.getByRole('button', { name: 'Thêm việc', exact: true }).click();
  await expect(page.getByLabel('Tên việc mới')).toHaveValue('');
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Nháp chưa lịch');
  await page.getByLabel('Tùy chọn công việc').press('Enter');
  // The floating editor covers the list on mobile. Exercise keyboard activation.
  await page.getByRole('button', { name: 'Xếp lịch', exact: true }).press('Enter');
  await expect(page.getByRole('dialog', { name: 'Thay đổi chưa lưu' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Xếp lịch' })).not.toBeChecked();
  await page.getByRole('dialog', { name: 'Thay đổi chưa lưu' }).getByRole('button', { name: 'Bỏ thay đổi' }).click();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Chưa có lịch');
  await expect(page.getByRole('checkbox', { name: 'Xếp lịch' })).toBeChecked();
});

test('deleting an opened saved note clears its draft and reload does not resurrect it', async ({ page }) => {
  await savedNote(page);
  await page.getByRole('button', { name: 'Quay lại danh sách' }).click();
  await page.locator('.note-open').click();
  await page.locator('.note-menu summary').click();
  await page.locator('.note-menu').getByRole('button', { name: 'Xóa', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa ghi chú', exact: true }).click();
  await expect(page.locator('.note-row')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('sidekick-draft-local'))).toBeNull();
  await page.reload();
  await expect(page.locator('.note-row')).toHaveCount(0);
  await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const cancel of ['button', 'escape']) {
  test(`autosave resumes after cancelling note deletion with ${cancel}`, async ({ page }) => {
    await savedNote(page);
    await page.locator('.note-menu summary').click();
    await page.getByLabel('Nội dung', { exact: true }).fill('Nội dung mới cần tự lưu');
    await page.locator('.note-menu').getByRole('button', { name: 'Xóa', exact: true }).click();
    if (cancel === 'button') await page.getByRole('dialog').getByRole('button', { name: 'Hủy', exact: true }).click();
    else await page.keyboard.press('Escape');
    await expect.poll(() => savedBodies(page)).toEqual(['Nội dung mới cần tự lưu']);
    await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
    await page.reload();
    await expect(page.locator('.notes-sidebar')).toContainText('Nội dung mới cần tự lưu');
  });
}

test('large JSON backup imports intact and remains exportable through the UI', async ({ page }) => {
  const stamp = '2026-12-02T00:00:00.000Z';
  const notes = Array.from({ length: 210 }, (_, i) => ({ id: 'large-' + i, title: 'Note ' + i, body: 'x'.repeat(50000), rev: 1, createdAt: stamp, updatedAt: stamp }));
  const buffer = Buffer.from(JSON.stringify({ version: 1, exportedAt: stamp, tasks: [], expenses: [], notes }));
  expect(buffer.length).toBeGreaterThan(10_000_000);
  await page.goto('/sao-luu');
  await page.locator('input[type=file]').setInputFiles({ name: 'large.json', mimeType: 'application/json', buffer });
  await expect(page.locator('.form-panel')).toContainText('Ghi chú: 210');
  await page.getByRole('button', { name: 'Thay thế toàn bộ', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã khôi phục');
  await expect.poll(async () => (await savedBodies(page)).length).toBe(210);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Xuất bản sao', exact: true }).click();
  const download = await pending;
  const stream = await download.createReadStream();
  const parts: Buffer[] = [];
  for await (const part of stream) parts.push(Buffer.from(part));
  const restored = JSON.parse(Buffer.concat(parts).toString());
  expect(restored.notes.sort((a: {id: string}, b: {id: string}) => a.id.localeCompare(b.id))).toEqual(notes.sort((a, b) => a.id.localeCompare(b.id))); 
});

test('amount groups thousands while typing, pasting and editing, and saves a numeric value', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/chi-tieu');
  await page.getByRole('button', { name: '+ Thêm khoản chi', exact: true }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Tiền có phân cách');
  const amount = page.getByLabel('Số tiền VND');
  await amount.fill('');
  await amount.pressSequentially('1000000');
  await expect(amount).toHaveValue('1.000.000');
  await amount.fill('250.000');
  await expect(amount).toHaveValue('250.000');
  // Backspace just after the separator removes a digit instead of getting stuck.
  await amount.evaluate((input: HTMLInputElement) => input.setSelectionRange(4, 4));
  await amount.press('Backspace');
  await expect(amount).toHaveValue('25.000');
  await amount.fill('');
  await expect(amount).toHaveValue('');
  await amount.fill('1234567');
  await expect(amount).toHaveValue('1.234.567');
  await page.locator(editorSubmit).click();
  await expect(page.locator('form.form-panel')).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', {name: 'Theo ngày', exact: true}).click();
  await page.locator('.month-day[aria-pressed=true]').click();
  await page.getByRole('button', { name: 'Sửa', exact: true }).click();
  await expect(amount).toHaveValue('1.234.567');
});

test('orphaned legacy note draft is preserved and can be explicitly saved under a new ID', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('orphan-seeded')) return;
    sessionStorage.setItem('orphan-seeded', 'yes');
    localStorage.setItem('sidekick-draft-local', JSON.stringify({
      screen: 'Note', id: 'deleted-legacy-note', expectedRev: 3,
      title: 'skill', body: 'skill: hướng dẫn\ntools: code chạy\n/update ngày xưa đưa vào tools',
    }));
  });
  await page.goto('/note');
  await expect(page.locator('.note-editor-toolbar')).toContainText('Chưa lưu được');
  await expect(page.locator('.note-save-recovery')).toContainText('Bản ghi gốc không còn tồn tại');
  await expect(page.locator('.note-live-status')).toContainText('Chưa lưu');
  await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('skill: hướng dẫn\ntools: code chạy\n/update ngày xưa đưa vào tools');
  expect(await savedBodies(page)).toEqual([]);
  await page.getByRole('button', { name: 'Lưu thành ghi chú mới', exact: true }).click();
  await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
  expect(await savedBodies(page)).toEqual(['skill: hướng dẫn\ntools: code chạy\n/update ngày xưa đưa vào tools']);
  await page.reload();
  await expect(page.locator('.note-row')).toHaveCount(1);
  await expect(page.locator('.note-preview')).toContainText('/update ngày xưa đưa vào tools');
});

test('stale revision never overwrites another edit; saving a copy retains both versions', async ({ page }) => {
  await savedNote(page);
  await page.getByLabel('Nội dung', { exact: true }).fill('Bản nháp riêng của tôi');
  await page.evaluate(async () => {
    const request = indexedDB.open('lich-ai');
    const db = await new Promise<IDBDatabase>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction('notes', 'readwrite');
        const table = transaction.objectStore('notes');
        const get = table.getAll();
        get.onsuccess = () => table.put({ ...get.result[0], body: 'Bản cập nhật khác', rev: get.result[0].rev + 1 });
        transaction.oncomplete = () => resolve(); transaction.onerror = () => reject(transaction.error);
      });
    } finally { db.close(); }
  });
  await expect(page.locator('.note-save-recovery')).toContainText('Bản ghi đã thay đổi từ khi mở');
  expect(await savedBodies(page)).toEqual(['Bản cập nhật khác']);
  await page.getByRole('button', { name: 'Lưu thành ghi chú mới', exact: true }).click();
  await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
  expect((await savedBodies(page)).sort()).toEqual(['Bản cập nhật khác', 'Bản nháp riêng của tôi'].sort());
});

test.describe('Khởi động khi mạng gián đoạn', () => {
  test.use({ serviceWorkers: 'block' });

  test('HTML cũ tự lấy phiên bản mới một lần và giữ đường dẫn', async ({ page, request }) => {
    const missing = await request.get('/main-retired.js');
    expect(missing.status()).toBe(404);
    let documents = 0;
    await page.route('**/note', async route => {
      if (++documents > 1) return route.continue();
      const response = await route.fetch();
      const html = await response.text();
      await route.fulfill({ response, body: html.replace(/main-[\w-]+\.js/, 'main-retired.js') });
    });
    await page.goto('/note');
    await expect(page.locator('.brand')).toBeVisible({ timeout: 12000 });
    await expect(page).toHaveURL(/\/note$/);
    expect(documents).toBe(2);
  });

  test('phục hồi khi Angular đã chạy nhưng phiên bản cũ lỗi trước khi mở lịch', async ({ page }) => {
    let documents = 0;
    await page.route('**/note', async route => {
      documents++;
      return route.continue();
    });
    await page.route('**/account-config.json', route => documents === 1
      ? route.fulfill({ json: {} })
      : route.continue());
    await page.route('**/ngsw.json?*', route =>
      route.fulfill({ json: { hashTable: { '/main-replacement.js': 'new' } } }),
    );
    await page.goto('/note');
    await expect(page.locator('app-root[ng-version] > p[role="alert"]')).toBeVisible();
    await expect(page.locator('.brand')).toBeVisible({ timeout: 12000 });
    expect(documents).toBe(2);
    await expect(page).toHaveURL(/\/note$/);
  });

  test('tải lại khi mã ứng dụng chưa khởi động được', async ({ page }) => {
    // WebKit may refetch the entry point before the user chooses to reload.
    let blocked = 0;
    await page.route('**/main-*.js', route => {
      blocked++;
      return route.abort();
    });
    await page.goto('/');
    const retry = page.getByRole('button', { name: 'Tải lại trang' });
    await expect(retry).toBeVisible({ timeout: 9000 });
    expect(blocked).toBeGreaterThan(0);
    await expect(page.locator('.brand')).toHaveCount(0);
    await page.unroute('**/main-*.js');
    await retry.click();
    await expect(page.locator('.brand')).toBeVisible();
  });

  test('lần đầu tự thử lại đúng một lần khi yêu cầu cấu hình bị treo', async ({ page }) => {
    let attempts = 0;
    await page.route('**/account-config.json', route => {
      if (++attempts === 2) return route.continue();
    });
    await page.goto('/');
    await expect(page.locator('.startup-help')).toBeVisible({ timeout: 8000 });
    await expect(page.locator('.brand')).toBeVisible({ timeout: 8000 });
    expect(attempts).toBe(2);
  });

  test('thiếu cấu hình không mở dữ liệu và có thể phục hồi bằng nút tải lại', async ({ page }) => {
    let attempts = 0;
    await page.route('**/account-config.json', () => { attempts++; });
    await page.goto('/');
    await expect(page.getByRole('alert')).toContainText('Không tải được cấu hình', { timeout: 16000 });
    expect(attempts).toBe(2);
    await expect(page.locator('.brand')).toHaveCount(0);
    await page.unroute('**/account-config.json');
    await page.getByRole('button', { name: 'Tải lại trang' }).click();
    await expect(page.locator('.brand')).toBeVisible();
  });

  test('có cấu hình đã lưu thì mở lại được khi mất kết nối', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.brand')).toBeVisible();
    let attempts = 0;
    await page.route('**/account-config.json', route => {
      attempts++;
      return route.abort();
    });
    await page.reload();
    await expect(page.locator('.brand')).toBeVisible();
    expect(attempts).toBe(1);
  });
});
