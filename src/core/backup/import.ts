import { backupSchema } from './backup';
import type { Database, Command } from '../db/database';
import { tables } from '../sync/transport';
import { createId } from '../lib/id';
import { validate, type RecordValue, type TableName } from '../db/schemas';
import { partitionImages } from '../sync/commands';
export type ImportConflict = {
  table: TableName;
  id: string;
  local: RecordValue;
  incoming: RecordValue;
};
export type ImportPreview = {
  images: Command['images'];
  conflicts: ImportConflict[];
  identical: number;
  counts: { scheduled: number; unscheduled: number; expenses: number; notes: number };
  revision: number;
};
function content(row: RecordValue): string {
  const ignored = new Set(['rev', 'createdAt', 'updatedAt']);
  return JSON.stringify(
    Object.entries(row)
      .filter(([k, v]) => !ignored.has(k) && v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}
export async function previewImport(db: Database, input: unknown): Promise<ImportPreview> {
  const backup = backupSchema.parse(input);
  return db.transaction(
    'r',
    [db.tasks, db.expenses, db.notes, db.incomes, db.monthlyBudgets, db.settings],
    async () => {
      const images: Command['images'] = [],
        conflicts: ImportConflict[] = [];
      let identical = 0;
      for (const table of tables)
        for (const row of table === 'incomes' || table === 'monthlyBudgets'
          ? backup.version === 2
            ? backup[table]
            : []
          : backup[table]) {
          const before = await db.records(table).get(row.id);
          if (!before) images.push({ table, id: row.id, after: row });
          else if (content(before) === content(row)) identical++;
          else conflicts.push({ table, id: row.id, local: before, incoming: row });
        }
      return {
        images,
        conflicts,
        identical,
        revision: await db.revision(),
        counts: {
          scheduled: backup.tasks.filter((t) => t.date).length,
          unscheduled: backup.tasks.filter((t) => !t.date).length,
          expenses: backup.expenses.length,
          notes: backup.notes.length,
        },
      };
    },
  );
}
/** Never replace data silently. A choice is required for every differing ID. */
export async function commitImport(
  db: Database,
  preview: ImportPreview,
  choices: Record<string, 'local' | 'incoming'>,
): Promise<void> {
  db.writeGuard();
  await db.transaction(
    'rw',
    [
      db.tasks,
      db.expenses,
      db.notes,
      db.settings,
      db.incomes,
      db.monthlyBudgets,
      db.outbox,
      db.undoEntries,
    ],
    async () => {
      if ((await db.revision()) !== preview.revision)
        throw new Error('Dữ liệu đã đổi. Xem lại bản nhập trước khi xác nhận.');
      const images = [...preview.images];
      for (const conflict of preview.conflicts) {
        const choice = choices[conflict.table + ':' + conflict.id];
        if (!choice) throw new Error('Chọn bản cần giữ cho từng ID trùng.');
        if (choice === 'incoming')
          images.push({
            table: conflict.table,
            id: conflict.id,
            before: conflict.local,
            after: {
              ...conflict.incoming,
              createdAt: conflict.local.createdAt,
              rev: conflict.local.rev + 1,
            },
          });
      }
      if (!images.length) return;
      for (const image of images) {
        if (!image.after || image.after.id !== image.id) throw new Error('Bản nhập không hợp lệ.');
        image.after = validate(image.table, image.after);
      }
      const groups = db.accountId ? partitionImages(images) : [];
      // Validate and enqueue every group in the same local transaction.
      // Sync sends groups in sequence and keeps unsent groups across outages.
      for (const image of images) if (image.after) await db.records(image.table).put(image.after);
      for (const group of groups)
        await db.outbox.add({
          id: createId(),
          sequence: await db.advance(),
          images: group,
          state: 'pending',
        });
      const sequence = await db.advance();
      await db.undoEntries.clear();
      await db.settings.put({ key: 'lastRestoreRev', value: sequence });
    },
  );
}
