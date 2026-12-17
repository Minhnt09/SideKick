import { test, expect } from '@playwright/test';
import {
  stagingKeys,
  fixtureAccounts,
  grantPreviewAccess,
  verifyPreview,
  login,
  addNote,
  synced,
  snapshot,
} from './helpers';
import type { Page } from '@playwright/test';

const noteTitle = 'PWA Preview offline thật';
const taskTitle = 'Việc thử offline Preview';
const expenseText = 'Khoản chi thử offline Preview';

async function expectOfflineRecords(page: Page) {
  await page.getByRole('button', { name: 'Note', exact: true }).click();
  await expect(page.getByText(noteTitle, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Công việc', exact: true }).click();
  await expect(page.getByLabel('Tên công việc', {exact:true})).toHaveValue(taskTitle);
  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  await expect(page.getByText(expenseText, { exact: true })).toBeVisible();
}
test('Preview PWA: actual network offline, offline reload, reconnect and recovery on empty browser', async ({
  page,
  context,
  browser,
}) => {
  const keys = stagingKeys(),
    fixtures = fixtureAccounts(keys);
  let fresh: Awaited<ReturnType<typeof browser.newContext>> | undefined;
  try {
    await grantPreviewAccess(context);
    await verifyPreview(context, keys.publishable);
    const a = await fixtures.create();
    await login(page, a);
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 30000 })
      .toBe(true);
    await page.getByRole('button', { name: 'Note', exact: true }).click();
    await expect(page.getByRole('button', { name: '+ Ghi chú', exact: true })).toBeVisible();
    // Control is claimed before the prefetch finishes on a hosted connection.
    // Offline reload requires the entire shell to have finished installing.
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            const manifest = await (await fetch('/ngsw.json')).json();
            const urls: string[] = manifest.assetGroups.flatMap((g: { urls: string[] }) => g.urls);
            try {
              return (
                await Promise.all(urls.map((url) => caches.match(new URL(url, location.href).href)))
              ).every(Boolean);
            } catch {
              return false;
            }
          }),
        { timeout: 60000 },
      )
      .toBe(true);
    await test.step('save with actual browser network offline and reload from production service worker', async () => {
      await context.setOffline(true);
      await addNote(page, noteTitle);
      await page.getByRole('button', { name: 'Công việc', exact: true }).click();
      await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
      await page.getByLabel('Tên', { exact: true }).fill(taskTitle);
      await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
      await expect(page.getByLabel('Tên công việc', {exact:true})).toHaveValue(taskTitle);
      await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
      await page.getByRole('button', { name: '+ Thêm khoản chi', exact: true }).click();
      await page.getByLabel('Nội dung', { exact: true }).fill(expenseText);
      await page.getByLabel('Số tiền VND').fill('12345');
      await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
      await expect(page.getByText(expenseText, { exact: true })).toBeVisible();
      await expect(page.getByLabel('Trạng thái đồng bộ', { exact: true })).toContainText(
        'Đã lưu trên máy',
      );
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
      await expectOfflineRecords(page);
      await page.close();
      const reopened = await context.newPage();
      await reopened.goto('/', { waitUntil: 'domcontentloaded' });
      await expectOfflineRecords(reopened);
      page = reopened;
    });
    await test.step('online event/periodic retry delivers once to hosted Supabase', async () => {
      await context.setOffline(false);
      await synced(page);
      const data = await snapshot(a);
      expect(data.notes).toMatchObject([
        { title: noteTitle, body: 'Synthetic Preview fixture only' },
      ]);
      expect(data.tasks).toMatchObject([{ title: taskTitle }]);
      expect(data.tasks[0].date).toBeFalsy();
      expect(data.expenses).toMatchObject([{ text: expenseText, amount: 12345 }]);
    });
    await test.step('empty app browser retrieves the offline-created note from hosted API', async () => {
      fresh = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await grantPreviewAccess(fresh);
      const second = await fresh.newPage();
      await login(second, a);
      await expectOfflineRecords(second);
      await fresh.close();
      fresh = undefined;
    });
  } finally {
    await context.setOffline(false);
    if (fresh) await fresh.close();
    await fixtures.cleanup();
  }
});
