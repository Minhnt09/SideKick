import { fixedClock } from './test-clock';
import { afterEach, expect, test } from 'vitest';
import { Database } from '../../src/core/db/database';
import { Operations } from '../../src/core/operations/operations';
import { exportBackup, restoreBackup } from '../../src/core/backup/backup';
import { searchNotes } from '../../src/core/db/queries';
const db = new Database('test-' + crypto.randomUUID());
const ops = new Operations(db, fixedClock);
const task = { title: 'Đọc tài liệu', status: 'todo', color: 'blue', createdBy: 'manual' };
afterEach(async () => {
  await db.tasks.clear();
  await db.expenses.clear();
  await db.notes.clear();
  await db.settings.clear();
  await db.undoEntries.clear();
  ops.history.length = 0;
});
test('giao dịch nhóm rollback khi một bản ghi sai', async () => {
  await expect(
    ops.applyBatch([
      { table: 'tasks', patch: task },
      { table: 'notes', patch: { title: '', body: '' } },
    ]),
  ).rejects.toThrow();
  expect(await db.tasks.count()).toBe(0);
  expect(await db.revision()).toBe(0);
});
test('xếp và bỏ lịch giữ ID, tăng rev và dataRev, hoàn tác đúng thay đổi', async () => {
  const entry = await ops.applyBatch([{ table: 'tasks', patch: task }]);
  const id = entry.images[0].id;
  await ops.applyBatch([
    { table: 'tasks', id, patch: { date: '2026-11-29', start: 1410, end: 1440 } },
  ]);
  const removal = await ops.applyBatch([
    { table: 'tasks', id, patch: { date: undefined, start: undefined, end: undefined } },
  ]);
  expect((await db.tasks.get(id))?.date).toBeUndefined();
  await ops.undo(removal.id);
  expect((await db.tasks.get(id))?.end).toBe(1440);
  expect(await db.revision()).toBe(4);
  await expect(ops.undo(entry.id)).rejects.toThrow();
});
test('khôi phục bị hủy nếu dữ liệu đổi sau lúc chụp bản sao', async () => {
  const backup = await exportBackup(db, fixedClock);
  await expect(
    restoreBackup(
      db,
      backup,
      async () => {
        await ops.applyBatch([{ table: 'tasks', patch: task }]);
      },
      fixedClock,
    ),
  ).rejects.toThrow('Dữ liệu đã đổi');
  expect(await db.tasks.count()).toBe(1);
});
test('khôi phục cùng ID và rev vẫn chặn hoàn tác cũ, settings không xuất', async () => {
  const old = await ops.applyBatch([{ table: 'tasks', patch: task }]);
  const backup = await exportBackup(db, fixedClock);
  expect(Object.keys(backup).sort()).toEqual([
    'expenses',
    'exportedAt',
    'incomes','monthlyBudgets',
    'notes',
    'tasks',
    'version',
  ]);
  await restoreBackup(db, backup, async () => {}, fixedClock);
  expect(await db.revision('lastRestoreRev')).toBe(2);
  await expect(ops.undo(old.id)).rejects.toThrow('hết hiệu lực');
});
test('lỗi tải bản sao không thay dữ liệu, ID trùng bị từ chối', async () => {
  await ops.applyBatch([{ table: 'tasks', patch: task }]);
  const backup = await exportBackup(db, fixedClock);
  await expect(
    restoreBackup(
      db,
      backup,
      async () => {
        throw new Error('download');
      },
      fixedClock,
    ),
  ).rejects.toThrow('download');
  await expect(
    restoreBackup(
      db,
      { ...backup, tasks: [...backup.tasks, ...backup.tasks] },
      async () => {},
      fixedClock,
    ),
  ).rejects.toThrow();
  expect(await db.revision()).toBe(1);
});
test('tìm Note không dấu, hoàn tác xóa', async () => {
  const created = await ops.applyBatch([
    { table: 'notes', patch: { title: 'Họp', body: 'Đọc báo cáo' } },
  ]);
  expect(searchNotes(await db.notes.toArray(), 'doc bao')).toHaveLength(1);
  const removed = await ops.applyBatch([
    { table: 'notes', id: created.images[0].id, remove: true },
  ]);
  await ops.undo(removed.id);
  expect((await db.notes.toArray())[0].rev).toBe(2);
});
test('undo nhóm không đảo một phần khi có xung đột', async () => {
  const batch = await ops.applyBatch([
    { table: 'tasks', patch: task },
    { table: 'tasks', patch: { ...task, title: 'Hai' } },
  ]);
  await ops.applyBatch([{ table: 'tasks', id: batch.images[1].id, patch: { title: 'Đã sửa' } }]);
  await expect(ops.undo(batch.id)).rejects.toThrow('đã thay đổi');
  expect(await db.tasks.count()).toBe(2);
  expect(await db.revision()).toBe(2);
});
test('Hoàn tác xóa cũ bị chặn kể cả ID vắng mặt sau khôi phục', async () => {
  const entry = await ops.applyBatch([{ table: 'tasks', patch: task }]);
  const deleted = await ops.applyBatch([{ table: 'tasks', id: entry.images[0].id, remove: true }]);
  await restoreBackup(db, await exportBackup(db, fixedClock), async () => {}, fixedClock);
  await expect(ops.undo(deleted.id)).rejects.toThrow('hết hiệu lực');
  expect(await db.tasks.count()).toBe(0);
});
test('schema chặn ngày sai, tiền lẻ, tên trắng, note quá dài', async () => {
  const cases = [
    { table: 'tasks' as const, patch: { ...task, date: '2026-02-30', start: 0, end: 1 } },
    {
      table: 'expenses' as const,
      patch: {
        text: 'cơm',
        date: '2026-11-29',
        amount: 1.5,
        category: 'other',
        createdBy: 'manual',
      },
    },
    { table: 'notes' as const, patch: { title: '  ', body: '' } },
    { table: 'notes' as const, patch: { title: 'note', body: 'x'.repeat(50001) } },
  ];
  for (const change of cases) await expect(ops.applyBatch([change])).rejects.toThrow();
  expect(await db.revision()).toBe(0);
});
test('lỗi ghi khôi phục rollback cả bảng và phiên bản', async () => {
  await ops.applyBatch([{ table: 'tasks', patch: task }]);
  const backup = await exportBackup(db, fixedClock);
  const reject = () => {
    throw new Error('Lỗi ghi');
  };
  db.tasks.hook('creating', reject);
  try {
    await expect(restoreBackup(db, backup, async () => {}, fixedClock)).rejects.toThrow('Lỗi ghi');
    expect(await db.tasks.count()).toBe(1);
    expect(await db.revision()).toBe(1);
  } finally {
    db.tasks.hook('creating').unsubscribe(reject);
  }
});
test('sao lưu sai phiên bản hoặc sai kiểu không ghi và không tải bản sao', async () => {
  const backup = await exportBackup(db, fixedClock);
  let downloads = 0;
  for (const input of [
    { ...backup, version: 3 },
    { ...backup, notes: 'sai' },
    { ...backup, exportedAt: 12 },
  ]) {
    await expect(
      restoreBackup(
        db,
        input,
        async () => {
          downloads++;
        },
        fixedClock,
      ),
    ).rejects.toThrow();
  }
  expect(downloads).toBe(0);
  expect(await db.revision()).toBe(0);
});
test('kết thúc bằng hoặc trước bắt đầu bị từ chối trong transaction', async () => {
  for (const end of [0, 59, 60])
    await expect(
      ops.applyBatch([{ table: 'tasks', patch: { ...task, date: '2026-11-29', start: 60, end } }]),
    ).rejects.toThrow();
  expect(await db.revision()).toBe(0);
});
test('Hoàn tác tăng dataRev một lần và rollback không tăng khi ghi lỗi giữa chừng', async () => {
  const group = await ops.applyBatch([
    { table: 'notes', patch: { title: 'Một', body: '' } },
    { table: 'notes', patch: { title: 'Hai', body: '' } },
  ]);
  expect(await db.revision()).toBe(1);
  const reject = () => {
    throw new Error('ghi lỗi');
  };
  db.notes.hook('deleting', reject);
  try {
    await expect(ops.undo(group.id)).rejects.toThrow('ghi lỗi');
    expect(await db.notes.count()).toBe(2);
    expect(await db.revision()).toBe(1);
  } finally {
    db.notes.hook('deleting').unsubscribe(reject);
  }
  await ops.undo(group.id);
  expect(await db.revision()).toBe(2);
});
test('lịch sử chỉ giữ 20 mục, thao tác sửa giữ createdAt và tăng rev', async () => {
  const created = await ops.applyBatch([{ table: 'tasks', patch: task }]);
  const id = created.images[0].id;
  const before = await db.tasks.get(id);
  for (let i = 0; i < 21; i++)
    await ops.applyBatch([{ table: 'tasks', id, patch: { title: 'Việc ' + i } }]);
  expect(ops.history).toHaveLength(20);
  const current = await db.tasks.get(id);
  expect(current?.createdAt).toBe(before?.createdAt);
  expect(current?.rev).toBe(22);
  expect(await db.revision()).toBe(22);
});
test('Hoàn tác xóa từ chối khi ID xuất hiện lại', async () => {
  const created = await ops.applyBatch([{ table: 'tasks', patch: task }]);
  const id = created.images[0].id;
  const before = await db.tasks.get(id);
  const removed = await ops.applyBatch([{ table: 'tasks', id, remove: true }]);
  if (!before) throw new Error('Thiếu fixture');
  await db.tasks.add(before);
  await expect(ops.undo(removed.id)).rejects.toThrow('đã thay đổi');
});
test('rollback giữa nhóm giữ nguyên rev và dataRev của bản ghi đã sửa', async () => {
  const created = await ops.applyBatch([{ table: 'tasks', patch: task }]);
  const id = created.images[0].id;
  const before = await db.tasks.get(id);
  await expect(
    ops.applyBatch([
      { table: 'tasks', id, patch: { title: 'Tên mới' } },
      { table: 'notes', patch: { title: '', body: '' } },
    ]),
  ).rejects.toThrow();
  expect(await db.tasks.get(id)).toEqual(before);
  expect(await db.revision()).toBe(1);
});
test('lastRestoreRev không đổi nếu khôi phục lỗi và dataRev cùng transaction khi thành công', async () => {
  const entry = await ops.applyBatch([{ table: 'tasks', patch: task }]);
  const backup = await exportBackup(db, fixedClock);
  await restoreBackup(db, backup, async () => {}, fixedClock);
  expect(await db.revision()).toBe(2);
  expect(await db.revision('lastRestoreRev')).toBe(2);
  await ops.applyBatch([{ table: 'tasks', id: entry.images[0].id, patch: { title: 'Đã sửa' } }]);
  await expect(
    restoreBackup(
      db,
      backup,
      async () => {
        throw new Error('tải lỗi');
      },
      fixedClock,
    ),
  ).rejects.toThrow('tải lỗi');
  expect(await db.revision()).toBe(3);
  expect(await db.revision('lastRestoreRev')).toBe(2);
});
test('thả kéo dùng rev chụp lúc bắt đầu, xung đột rollback cả nhóm và không tăng dataRev', async () => {
  const created = await ops.applyBatch([
    { table: 'tasks', patch: { ...task, date: '2026-11-23', start: 420, end: 480 } },
  ]);
  const id = created.images[0].id;
  await ops.applyBatch([{ table: 'tasks', id, patch: { start: 450, end: 510 } }]);
  const rev = await db.revision(),
    history = ops.history.length;
  await expect(
    ops.applyBatch([
      { table: 'notes', patch: { title: 'Không được lưu', body: '' } },
      { table: 'tasks', id, expectedRev: 1, patch: { start: 435, end: 495 } },
    ]),
  ).rejects.toThrow('đã thay đổi');
  expect(await db.notes.count()).toBe(0);
  expect(await db.revision()).toBe(rev);
  expect(ops.history.length).toBe(history);
  expect((await db.tasks.get(id))?.start).toBe(450);
});
test('hai phiên cùng khôi phục chỉ có một giao dịch thành công', async () => {
  const { images } = await ops.applyBatch([{ table: 'tasks', patch: task }]);
  const id = images[0].id;
  const deletion = await ops.applyBatch([{ table: 'tasks', id, remove: true }]);
  const attempts = await Promise.allSettled(
    [1, 2].map(() => new Operations(db, fixedClock).undo(deletion.id)),
  );
  expect(attempts.filter(a => a.status === 'fulfilled')).toHaveLength(1);
  expect((await db.tasks.get(id))?.title).toBe(task.title);
  expect(await db.revision()).toBe(3);
  expect(await db.outbox.count()).toBe(0);
});
test('giới hạn 20 thao tác kể cả khi mở lại', async () => {
  const first = await ops.applyBatch([{ table: 'tasks', patch: task }]);
  for (let i = 0; i < 20; i++) await ops.applyBatch([{ table: 'tasks', patch: task }]);
  expect(await db.undoEntries.count()).toBe(20);
  await expect(new Operations(db, fixedClock).undo(first.id)).rejects.toThrow();
  expect(await db.tasks.count()).toBe(21);
});
