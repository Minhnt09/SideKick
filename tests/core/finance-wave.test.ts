import Dexie from 'dexie';
import { test, expect } from 'vitest';
import { Database } from '../../src/core/db/database';
import { Operations } from '../../src/core/operations/operations';
import { exportBackup, restoreBackup } from '../../src/core/backup/backup';
import { commitImport, previewImport } from '../../src/core/backup/import';
import { parseCommand } from '../../src/core/parser/rule-parser';
import { fixedClock } from './test-clock';
const month = '2026-12';
const income = {
  amount: 12000000,
  source: 'salary',
  date: '2026-12-01',
  text: 'Lương',
  createdBy: 'manual',
};
test('upgrade Dexie v2 preserves records, commands, undo, drafts and settings', async () => {
  const name = 'upgrade-' + crypto.randomUUID();
  const old = new Dexie(name);
  old
    .version(2)
    .stores({
      tasks: 'id,date,status',
      expenses: 'id,date',
      notes: 'id,updatedAt',
      settings: 'key',
      outbox: 'id,state,sequence',
      undoEntries: 'id,dataRev',
      localState: 'key',
    });
  for (const t of old.tables)
    await t.put({
      id: 'existing',
      key: 'existing',
      value: 13,
      rev: 1,
      state: 'pending',
      sequence: 1,
    });
  const rows = await Promise.all(old.tables.map((t) => t.toArray()));
  const names = old.tables.map((t) => t.name);
  old.close();
  const db = new Database(name);
  try {
    await db.open();
    expect(db.verno).toBe(3);
    expect(await Promise.all(names.map((t) => db.table(t).toArray()))).toEqual(rows);
    expect(await db.incomes.count()).toBe(0);
    expect(await db.monthlyBudgets.count()).toBe(0);
  } finally {
    await db.delete();
  }
});
test('V1 preserves finance; V2 round trips and rejects malformed or duplicate records atomically', async () => {
  const db = new Database('finance-' + crypto.randomUUID());
  const ops = new Operations(db, fixedClock);
  try {
    const create = await ops.applyBatch([
      { table: 'incomes', patch: income },
      { table: 'monthlyBudgets', id: month, expectedRev: 0, patch: { cap: 3000000 } },
    ]);
    const v2 = await exportBackup(db, fixedClock);
    expect(v2.version).toBe(2);
    if (v2.version !== 2) throw Error();
    const v1 = { version: 1, exportedAt: v2.exportedAt, tasks: [], expenses: [], notes: [] };
    await restoreBackup(
      db,
      v1,
      async (previous) => {
        expect(previous).toEqual(v2);
      },
      fixedClock,
    );
    expect(await exportBackup(db, fixedClock)).toEqual(v2);
    await expect(ops.undo(create.id)).rejects.toThrow();
    await restoreBackup(db, { ...v2, incomes: [], monthlyBudgets: [] }, async () => {}, fixedClock);
    await restoreBackup(db, v2, async () => {}, fixedClock);
    for (const invalid of [
      { ...v2, incomes: [...v2.incomes, ...v2.incomes] },
      { ...v2, monthlyBudgets: [{ ...v2.monthlyBudgets[0], id: '2026-13' }] },
    ]) {
      await expect(restoreBackup(db, invalid, async () => {}, fixedClock)).rejects.toThrow();
    }
    expect(await exportBackup(db, fixedClock)).toEqual(v2);
    const preview = await previewImport(db, {
      ...v2,
      monthlyBudgets: [{ ...v2.monthlyBudgets[0], cap: 500000 }],
    });
    expect(preview.conflicts.length).toBe(1);
    await commitImport(db, preview, { ['monthlyBudgets:' + month]: 'incoming' });
    expect((await db.monthlyBudgets.get(month))?.cap).toBe(500000);
  } finally {
    await db.delete();
  }
});
test('budget conflict rolls back full batch; undo and reactivation preserve revision and queue order', async () => {
  const db = new Database('finance-' + crypto.randomUUID(), 'test-account');
  const ops = new Operations(db, fixedClock);
  try {
    const create = await ops.applyBatch([
      { table: 'monthlyBudgets', id: month, expectedRev: 0, patch: { cap: 100 } },
    ]);
    await expect(
      ops.applyBatch([
        { table: 'incomes', patch: income },
        { table: 'monthlyBudgets', id: month, expectedRev: 0, patch: { cap: 1 } },
      ]),
    ).rejects.toThrow();
    expect(await db.incomes.count()).toBe(0);
    await ops.undo(create.id);
    expect(await db.monthlyBudgets.get(month)).toMatchObject({ rev: 2, cap: 0 });
    await ops.applyBatch([
      { table: 'monthlyBudgets', id: month, expectedRev: 2, patch: { cap: 200 } },
    ]);
    expect(
      (await db.outbox.orderBy('sequence').toArray()).map((c) => c.images[0].after?.rev),
    ).toEqual([1, 2, 3]);
  } finally {
    await db.delete();
  }
});
test('explicit income, expense, transfer and scheduled work stay distinct', () => {
  const parse = (s: string) => parseCommand(s, { tasks: [], today: '2026-12-14' });
  expect(parse('hôm qua nhận lương 18tr')).toMatchObject({
    kind: 'ready',
    changes: [
      { table: 'incomes', patch: { source: 'salary', amount: 18000000, date: '2026-12-13' } },
    ],
  });
  expect(parse('nhận thưởng 2tr')).toMatchObject({
    kind: 'ready',
    changes: [{ table: 'incomes', patch: { source: 'bonus' } }],
  });
  expect(parse('ăn sáng 35k')).toMatchObject({ changes: [{ table: 'expenses' }] });
  expect(parse('mai 8h họp team')).toMatchObject({ changes: [{ table: 'tasks' }] });
  expect(parse('chuyển khoản 2tr').kind).toBe('clarify');
});
