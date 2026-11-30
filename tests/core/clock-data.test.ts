import { expect, test } from 'vitest';
import { Database } from '../../src/core/db/database';
import { Operations } from '../../src/core/operations/operations';
import { exportBackup, restoreBackup } from '../../src/core/backup/backup';
test('timestamp tạo/sửa/Hoàn tác và xuất bản sao đều lấy clock tiêm vào', async () => {
  const db = new Database('clock-' + crypto.randomUUID());
  let date = new Date('2026-12-31T23:59:00Z');
  const clock = () => date;
  const ops = new Operations(db, clock);
  try {
    const entry = await ops.applyBatch([
      {
        table: 'tasks',
        patch: { title: 'Clock', color: 'blue', status: 'todo', createdBy: 'manual' },
      },
    ]);
    const id = entry.images[0].id;
    expect((await db.tasks.get(id))?.createdAt).toBe('2026-12-31T23:59:00.000Z');
    date = new Date('2027-01-01T00:01:00Z');
    const update = await ops.applyBatch([{ table: 'tasks', id, patch: { title: 'Sửa' } }]);
    expect((await db.tasks.get(id))?.updatedAt).toBe('2027-01-01T00:01:00.000Z');
    date = new Date('2027-01-01T00:02:00Z');
    await ops.undo(update.id);
    expect((await db.tasks.get(id))?.updatedAt).toBe(date.toISOString());
    const backup = await exportBackup(db, clock);
    expect(backup.exportedAt).toBe(date.toISOString());
    await restoreBackup(
      db,
      backup,
      async (before) => {
        expect(before.exportedAt).toBe(date.toISOString());
      },
      clock,
    );
  } finally {
    await db.delete();
  }
});
