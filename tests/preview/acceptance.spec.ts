import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import {
  stagingKeys,
  fixtureAccounts,
  grantPreviewAccess,
  verifyPreview,
  login,
  synced,
  retry,
  logout,
  addNote,
  snapshot,
} from './helpers';

test('Preview UI: real login, JSON v1 retry, empty browser recovery and account isolation', async ({
  page,
  context,
  browser,
}) => {
  const keys = stagingKeys(),
    fixtures = fixtureAccounts(keys);
  let fresh: Awaited<ReturnType<typeof browser.newContext>> | undefined;
  try {
    await grantPreviewAccess(context);
    await test.step('deployed config, exact staging publishable key, CSP and closed signup', () =>
      verifyPreview(context, keys.publishable));
    const a = await fixtures.create(),
      b = await fixtures.create();
    await test.step('sign in through the actual Preview UI', () => login(page, a));
    const fixture = JSON.parse(
      readFileSync(fileURLToPath(new URL('../accounts/fixtures/v1.json', import.meta.url)), 'utf8'),
    );
    const prefix = randomUUID();
    for (const table of ['tasks', 'expenses', 'notes'])
      for (const row of fixture[table]) row.id = prefix + '-' + row.id;
    const file = {
      name: 'preview-fixture-v1.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(fixture)),
    };
    let lose = true,
      lost = false;
    await test.step('preview all four groups before import; retry a lost response without duplicates', async () => {
      await context.route('**/rest/v1/rpc/apply_command', async (route) => {
        if (lose) {
          await route.fetch();
          lost = true;
          await route.abort('failed');
        } else await route.continue();
      });
      await page.getByRole('button', { name: 'Sao lưu', exact: true }).click();
      await page.getByLabel('Khôi phục từ tệp', { exact: true }).setInputFiles(file);
      for (const text of ['Việc có lịch: 1', 'Việc chưa xếp lịch: 1', 'Khoản chi: 1', 'Ghi chú: 1'])
        await expect(page.getByText(text, { exact: true })).toBeVisible();
      expect((await snapshot(a)).tasks).toHaveLength(0);
      await page.getByRole('button', { name: 'Xác nhận nhập vào tài khoản', exact: true }).click();
      await expect.poll(() => lost, { timeout: 20000 }).toBe(true);
      await expect(page.getByLabel('Trạng thái đồng bộ', { exact: true })).toContainText(
        'Đã lưu trên máy',
      );
      const remote = await snapshot(a);
      expect(remote.tasks).toHaveLength(2);
      expect(remote.expenses).toHaveLength(1);
      expect(remote.notes).toHaveLength(1);
      lose = false;
      await retry(page);
      await synced(page);
      await context.unroute('**/rest/v1/rpc/apply_command');
      await page.getByLabel('Khôi phục từ tệp', { exact: true }).setInputFiles(file);
      await expect(
        page.getByText('Bản giống hệt được bỏ qua: 4. ID mới: 0.', { exact: true }),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Xác nhận nhập vào tài khoản', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Xác nhận nhập vào tài khoản', exact: true }),
      ).toHaveCount(0);
      await synced(page);
    });
    await test.step('empty app browser logs in again and exports matching IDs, dates, time, VND and Note', async () => {
      fresh = await browser.newContext({ serviceWorkers: 'block' });
      await grantPreviewAccess(fresh);
      const second = await fresh.newPage();
      await login(second, a);
      await second.getByRole('button', { name: 'Sao lưu', exact: true }).click();
      const downloading = second.waitForEvent('download');
      await second.getByRole('button', { name: 'Xuất bản sao', exact: true }).click();
      const stream = await (await downloading).createReadStream();
      const chunks = [];
      for await (const chunk of stream!) chunks.push(chunk);
      const exported = JSON.parse(Buffer.concat(chunks).toString());
      for (const table of ['tasks', 'expenses', 'notes'])
        expect(exported[table].map((r: { id: string }) => r.id).sort()).toEqual(
          fixture[table].map((r: { id: string }) => r.id).sort(),
        );
      expect(
        exported.tasks.find((r: { id: string }) => r.id.endsWith('legacy-task')),
      ).toMatchObject({ date: '2026-11-30', start: 540, end: 600, title: 'Có lịch' });
      expect(
        exported.tasks.find((r: { id: string }) => r.id.endsWith('legacy-unscheduled')).date,
      ).toBeUndefined();
      expect(exported.expenses[0]).toMatchObject({
        amount: 45000,
        date: '2026-11-30',
        text: 'Cơm',
      });
      expect(exported.notes[0].body).toBe(fixture.notes[0].body);
      await second.getByRole('button', { name: 'Ghi chú', exact: true }).click();
      await expect(
        second
          .getByRole('region', { name: 'Danh sách ghi chú', exact: true })
          .getByRole('region', { name: 'Danh sách', exact: true }),
      ).toContainText(fixture.notes[0].title);
      await fresh.close();
      fresh = undefined;
    });
    await test.step('API outage keeps local edit across reload and account A → B → A in one browser', async () => {
      await context.route('**/rest/v1/**', (route) => route.abort('internetdisconnected'));
      await addNote(page, 'Offline Preview A');
      await expect(page.getByLabel('Trạng thái đồng bộ', { exact: true })).toContainText(
        'Đã lưu trên máy',
      );
      await page.reload();
      await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
      await expect(
        page
          .getByRole('region', { name: 'Danh sách ghi chú', exact: true })
          .getByRole('region', { name: 'Danh sách', exact: true }),
      ).toContainText('Offline Preview A');
      page.on('dialog', (dialog) => dialog.accept());
      await logout(page);
      await context.unroute('**/rest/v1/**');
      await login(page, b);
      await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
      await expect(
        page
          .getByRole('region', { name: 'Danh sách ghi chú', exact: true })
          .getByRole('region', { name: 'Danh sách', exact: true }),
      ).toContainText('Chưa có ghi chú');
      await expect(page.getByText('Offline Preview A', { exact: true })).toHaveCount(0);
      await addNote(page, 'Riêng tài khoản B');
      await synced(page);
      expect((await snapshot(b)).notes).toHaveLength(1);
      await logout(page);
      await login(page, a);
      await synced(page);
      await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
      await expect(
        page
          .getByRole('region', { name: 'Danh sách ghi chú', exact: true })
          .getByRole('region', { name: 'Danh sách', exact: true }),
      ).toContainText('Offline Preview A');
      await expect(page.getByText('Riêng tài khoản B', { exact: true })).toHaveCount(0);
      expect((await snapshot(a)).notes).toHaveLength(2);
    });
  } finally {
    if (fresh) await fresh.close();
    await fixtures.cleanup();
  }
});
