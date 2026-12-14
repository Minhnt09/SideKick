import Dexie, { type Table } from 'dexie';
import type { Task, Expense, Income, MonthlyBudget, Note, RecordValue, TableName } from './schemas';
import type { UndoEntry } from '../operations/operations';

export type Command = {
  id: string;
  sequence: number;
  images: UndoEntry['images'];
  state: 'pending' | 'conflict' | 'invalid';
};
export type LocalState = { key: string; value: unknown };

export type Revision = { key: string; value: number };
export class Database extends Dexie {
  tasks!: Table<Task, string>;
  expenses!: Table<Expense, string>;
  incomes!: Table<Income, string>;
  monthlyBudgets!: Table<MonthlyBudget, string>;
  notes!: Table<Note, string>;
  settings!: Table<Revision, string>;
  outbox!: Table<Command, string>;
  undoEntries!: Table<UndoEntry, string>;
  localState!: Table<LocalState, string>;
  writable = true;
  constructor(
    name = 'lich-ai',
    readonly accountId?: string,
  ) {
    super(name);
    this.version(1).stores({
      tasks: 'id,date,status',
      expenses: 'id,date',
      notes: 'id,updatedAt',
      settings: 'key',
    });
    this.version(2).stores({
      outbox: 'id,state,sequence',
      undoEntries: 'id,dataRev',
      localState: 'key',
    });
    this.version(3).stores({ incomes: 'id,date', monthlyBudgets: 'id' });
  }
  writeGuard(): void {
    if (!this.writable) throw new Error('Chế độ chỉ đọc. Bạn vẫn có thể xem và xuất bản sao.');
  }
  records(name: TableName): Table<RecordValue, string> {
    return this.table(name);
  }
  async revision(key = 'dataRev'): Promise<number> {
    return (await this.settings.get(key))?.value ?? 0;
  }
  async advance(): Promise<number> {
    const value = (await this.revision()) + 1;
    await this.settings.put({ key: 'dataRev', value });
    return value;
  }
}

export { liveQuery } from 'dexie';
