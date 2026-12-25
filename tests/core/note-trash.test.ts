import { test, expect } from 'vitest';
import { fixedClock } from './test-clock';
import { Database } from '../../src/core/db/database';
import { Operations } from '../../src/core/operations/operations';
import { changeLocalTrash, localTrash } from '../../src/core/operations/note-trash';

test('local note trash preserves content and rejects a stale deletion token', async () => {
  const db = new Database('trash-' + crypto.randomUUID());
  const ops = new Operations(db, fixedClock);
  const now = fixedClock();
  try {
    const created = await ops.applyBatch([{ table: 'notes', patch: { title: 'A', body: 'Body' } }]);
    const id = created.images[0].id;
    const remove = () => ops.applyBatch([{ table: 'notes', id, remove: true }]);
    const first = await remove();
    const deleted = await localTrash(db, now);
    await ops.undo(first.id);
    expect(await localTrash(db, now)).toEqual([]);
    await remove();
    await expect(changeLocalTrash(db, deleted, false, now)).rejects.toThrow();
    const current = await localTrash(db, now);
    await changeLocalTrash(db, current, true, now);
    expect(await db.notes.get(id)).toMatchObject({ title: 'A', body: 'Body', rev: 3 });
    const last = await remove();
    await changeLocalTrash(db, await localTrash(db, now), false, now);
    expect(await localTrash(db, now)).toEqual([]);
    await expect(ops.undo(last.id)).rejects.toThrow();
    expect(await db.notes.count()).toBe(0);
  } finally {
    await db.delete();
  }
});

test('trash outlives undo history and expires at 30 days', async () => {
  const db = new Database('trash-' + crypto.randomUUID());
  const ops = new Operations(db, fixedClock);
  try {
    const created = await ops.applyBatch([{ table: 'notes', patch: { title: 'B', body: '' } }]);
    await ops.applyBatch([{ table: 'notes', id: created.images[0].id, remove: true }]);
    await db.undoEntries.clear();
    expect(await localTrash(db, fixedClock())).toHaveLength(1);
    expect(await localTrash(db, new Date(+fixedClock() + 30 * 86400000))).toEqual([]);
  } finally {
    await db.delete();
  }
});
