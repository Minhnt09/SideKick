import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import {
  fixtureAccounts,
  stagingKeys,
  grantPreviewAccess,
  verifyPreview,
  login,
  addNote,
  synced,
  retry,
  snapshot,
  projectRef,
} from './helpers';
function sql(query: string, readOnly = true) {
  try {
    return JSON.parse(
      execFileSync(
        'npx',
        [
          'supabase',
          'db',
          'query',
          '--remote=' + projectRef,
          ...(readOnly ? ['--read-only'] : ['--yes']),
          query,
          '-o',
          'json',
        ],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
      ),
    ).rows;
  } catch {
    throw new Error('Staging operation failed; database credentials omitted');
  }
}
test('hosted write outage: server readonly retains queue, reads and export work, restored control resumes writes', async ({
  page,
  context,
}) => {
  const before = sql('select read_only from private.controls where id=true')[0].read_only;
  expect(before).toBe(false);
  const fixtures = fixtureAccounts(stagingKeys());
  let changed = false;
  try {
    await grantPreviewAccess(context);
    const a = await fixtures.create();
    await test.step('current Preview uses staging and closed signup', () =>
      verifyPreview(context, stagingKeys().publishable));
    await login(page, a);
    await addNote(page, 'Trước sự cố hosted');
    await synced(page);
    await test.step('server refuses queued write while snapshot remains readable', async () => {
      sql('update private.controls set read_only=true where id=true', false);
      changed = true;
      await addNote(page, 'Bản chờ hosted readonly');
      await expect(page.getByLabel('Trạng thái đồng bộ', { exact: true })).toContainText(
        'Chỉ đọc',
        { timeout: 20000 },
      );
      const remote = await snapshot(a);
      expect(remote.readOnly).toBe(true);
      expect(remote.notes).toHaveLength(1);
      await expect(
        page
          .getByRole('region', { name: 'Danh sách ghi chú', exact: true })
          .getByRole('region', { name: 'Danh sách', exact: true }),
      ).toContainText('Trước sự cố hosted');
    });
    await test.step('export preserves both synced data and queued local edit during actual server outage', async () => {
      await page.getByRole('button', { name: 'Sao lưu', exact: true }).click();
      const downloading = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Xuất bản sao', exact: true }).click();
      const stream = await (await downloading).createReadStream();
      const chunks = [];
      for await (const chunk of stream!) chunks.push(chunk);
      const backup = JSON.parse(Buffer.concat(chunks).toString());
      expect(backup.notes.map((n: { title: string }) => n.title).sort()).toEqual(
        ['Trước sự cố hosted', 'Bản chờ hosted readonly'].sort(),
      );
    });
    await test.step('technical telemetry records readonly without document content', async () => {
      await expect
        .poll(
          () =>
            sql(
              `select count(*)::int as count from private.technical_events where user_id='${a.id}' and code='readonly'`,
            )[0].count,
          { timeout: 20000 },
        )
        .toBeGreaterThan(0);
    });
    await test.step('restore original control and deliver pending write once', async () => {
      sql('update private.controls set read_only=false where id=true', false);
      changed = false;
      await retry(page);
      await expect.poll(async () => (await snapshot(a)).notes.length, { timeout: 45000 }).toBe(2);
      await synced(page);
      expect((await snapshot(a)).readOnly).toBe(false);
    });
  } finally {
    if (changed) sql('update private.controls set read_only=false where id=true', false);
    expect(sql('select read_only from private.controls where id=true')[0].read_only).toBe(before);
    await fixtures.cleanup();
  }
});
