import Dexie, { type Table } from 'dexie';
import type { Task, Expense, Note, RecordValue, TableName } from './schemas';

export type Revision = { key: string; value: number };
export class Database extends Dexie {
  tasks!: Table<Task, string>;
  expenses!: Table<Expense, string>;
  notes!: Table<Note, string>;
  settings!: Table<Revision, string>;
  constructor(name = 'lich-ai') {
    super(name);
    this.version(1).stores({ tasks: 'id,date,status', expenses: 'id,date', notes: 'id,updatedAt', settings: 'key' });
  }
  records(name: TableName): Table<RecordValue, string> { return this.table(name); }
  async revision(key = 'dataRev'): Promise<number> {
    return (await this.settings.get(key))?.value ?? 0;
  }
  async advance(): Promise<number> {
    const value = await this.revision() + 1;
    await this.settings.put({ key: 'dataRev', value });
    return value;
  }
}
