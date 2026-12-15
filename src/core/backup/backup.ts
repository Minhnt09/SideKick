import type { Clock } from '../lib/time';
import { strictObject, literal, union, array, iso, refine, type infer as Infer } from 'zod/mini';
import type { Database } from '../db/database';
import { taskSchema, expenseSchema, noteSchema, incomeSchema, budgetSchema } from '../db/schemas';
import { snapshot } from '../db/queries';

const common = {
  exportedAt: iso.datetime(),
  tasks: array(taskSchema),
  expenses: array(expenseSchema),
  notes: array(noteSchema),
};
export const backupSchema = union([
  strictObject({ ...common, version: literal(1) }),
  strictObject({
    ...common,
    version: literal(2),
    incomes: array(incomeSchema),
    monthlyBudgets: array(budgetSchema),
  }),
]).check(
  refine(
    (data) =>
      [
        data.tasks,
        data.expenses,
        data.notes,
        ...(data.version === 2 ? [data.incomes, data.monthlyBudgets] : []),
      ].every((rows) => new Set(rows.map((row) => row.id)).size === rows.length),
    'ID trùng trong một bảng.',
  ),
);
export type Backup = Infer<typeof backupSchema>;

export async function readBackup(file: Pick<File, 'size' | 'text'>): Promise<Backup> {
  let input: unknown;
  try {
    input = JSON.parse(await file.text());
  } catch {
    throw new Error(
      'Không đọc được tệp JSON. Chọn bản sao đầy đủ do SideKick xuất; dữ liệu chưa thay đổi.',
    );
  }
  const result = backupSchema.safeParse(input);
  if (!result.success) {
    const path = result.error.issues[0]?.path.join('.') || 'nội dung';
    throw new Error(
      'Bản sao không hợp lệ tại ' +
        path +
        '. Kiểm tra giới hạn dữ liệu; chưa có bản ghi nào được nhập.',
    );
  }
  return result.data;
}
export async function exportBackup(db: Database, clock: Clock): Promise<Backup> {
  const data = await snapshot(db);
  return {
    version: 2,
    incomes: data.incomes,
    monthlyBudgets: data.monthlyBudgets,
    exportedAt: clock().toISOString(),
    tasks: data.tasks,
    expenses: data.expenses,
    notes: data.notes,
  };
}
export async function restoreBackup(
  db: Database,
  input: unknown,
  download: (data: Backup) => Promise<void>,
  clock: Clock,
): Promise<void> {
  db.writeGuard();
  if (db.accountId) throw new Error('Cần nhập có kiểm tra xung đột cho tài khoản.');
  const replacement = backupSchema.parse(input);
  const before = await snapshot(db);
  await download({
    version: 2,
    incomes: before.incomes,
    monthlyBudgets: before.monthlyBudgets,
    exportedAt: clock().toISOString(),
    tasks: before.tasks,
    expenses: before.expenses,
    notes: before.notes,
  });
  await db.transaction(
    'rw',
    [db.tasks, db.expenses, db.notes, db.incomes, db.monthlyBudgets, db.settings, db.undoEntries],
    async () => {
      if ((await db.revision()) !== before.dataRev)
        throw new Error('Dữ liệu đã đổi. Hãy thử khôi phục lại.');
      if (replacement.version === 2) {
        await db.incomes.clear();
        await db.monthlyBudgets.clear();
        await db.incomes.bulkAdd(replacement.incomes);
        await db.monthlyBudgets.bulkAdd(replacement.monthlyBudgets);
      }
      await db.undoEntries.clear();
      await db.tasks.clear();
      await db.expenses.clear();
      await db.notes.clear();
      await db.tasks.bulkAdd(replacement.tasks);
      await db.expenses.bulkAdd(replacement.expenses);
      await db.notes.bulkAdd(replacement.notes);
      const value = await db.advance();
      await db.settings.put({ key: 'lastRestoreRev', value });
    },
  );
}
