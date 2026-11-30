import { expect, test } from 'vitest';
import { expenseSummary } from '../../src/core/lib/expense-summary';
import { Database } from '../../src/core/db/database';
import { Operations } from '../../src/core/operations/operations';
import { fixedClock } from './test-clock';
import { categories } from '../../src/core/db/schemas';

test('tháng chứa ngày chọn, tuần qua hai tháng và tháng không có khoản', () => {
  const rows = [
    { date: '2026-11-30', amount: 40000, category: 'food' as const },
    { date: '2026-12-01', amount: 70000, category: 'transport' as const },
    { date: '2026-12-02', amount: 10000, category: 'food' as const },
  ];
  expect(expenseSummary(rows, '2026-11-30')).toMatchObject({ day: 40000, month: 40000 });
  const december = expenseSummary(rows, '2026-12-01');
  expect(december).toMatchObject({ day: 70000, month: 80000 });
  expect(december.groups.map((row) => row.category)).toEqual([...categories]);
  expect(december.groups.find((row) => row.category === 'food')?.amount).toBe(10000);
  expect(expenseSummary(rows, '2027-01-01')).toEqual({
    day: 0,
    month: 0,
    groups: categories.map((category) => ({ category, amount: 0 })),
  });
});
test('sửa tiền/nhóm, đổi ngày, xóa cập nhật tổng; Hoàn tác trả lại', async () => {
  const db = new Database('summary-' + crypto.randomUUID()),
    ops = new Operations(db, fixedClock);
  const summary = async () => expenseSummary(await db.expenses.toArray(), '2026-11-30');
  try {
    const created = await ops.applyBatch([
      {
        table: 'expenses',
        patch: {
          text: 'Cơm',
          date: '2026-11-30',
          amount: 40000,
          category: 'food',
          createdBy: 'manual',
        },
      },
    ]);
    const id = created.images[0].id;
    for (const patch of [{ amount: 50000, category: 'other' }, { date: '2026-12-01' }]) {
      const before = await summary();
      const edit = await ops.applyBatch([{ table: 'expenses', id, patch }]);
      const after = await summary();
      expect(after.month).toBe('date' in patch ? 0 : 50000);
      expect(after.groups.find((row) => row.category === 'food')?.amount).toBe(0);
      await ops.undo(edit.id);
      expect(await summary()).toEqual(before);
    }
    const removed = await ops.applyBatch([{ table: 'expenses', id, remove: true }]);
    expect((await summary()).month).toBe(0);
    await ops.undo(removed.id);
    expect((await summary()).month).toBe(40000);
    expect((await summary()).day).toBe(40000);
  } finally {
    await db.delete();
  }
});
