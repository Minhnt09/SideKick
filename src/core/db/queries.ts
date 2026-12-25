import { noteText } from '../lib/note-content';
import type { Database } from './database';
import { normalize } from '../lib/time';
export async function snapshot(db: Database) {
  return db.transaction(
    'r',
    [db.tasks, db.expenses, db.notes, db.settings, db.incomes, db.monthlyBudgets],
    async () => ({
      incomes: await db.incomes.toArray(),
      monthlyBudgets: await db.monthlyBudgets.toArray(),
      tasks: await db.tasks.toArray(),
      expenses: await db.expenses.toArray(),
      notes: await db.notes.orderBy('updatedAt').reverse().toArray(),
      dataRev: await db.revision(),
      lastRestoreRev: await db.revision('lastRestoreRev'),
    }),
  );
}
export function searchNotes<
  T extends { title: string; body: string; updatedAt: string; id: string },
>(notes: T[], query: string): T[] {
  return notes
    .filter((note) => normalize(note.title + '\n' + noteText(note.body)).includes(normalize(query)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
}
