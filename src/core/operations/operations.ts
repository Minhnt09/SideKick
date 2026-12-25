import { trackNoteChanges } from './note-trash';
import type { Clock } from '../lib/time';
import { createId } from '../lib/id';
import type { Database } from '../db/database';
import { validate, type TableName, type RecordValue } from '../db/schemas';

export type Change = {
  table: TableName;
  id?: string;
  expectedRev?: number;
  patch?: Record<string, unknown>;
  remove?: boolean;
};
type Image = { table: TableName; id: string; before?: RecordValue; after?: RecordValue };
export type UndoEntry = { id: string; dataRev: number; at?: string; images: Image[] };
export class Operations {
  readonly history: UndoEntry[] = [];
  constructor(
    readonly db: Database,
    readonly clock: Clock,
  ) {}
  async applyBatch(changes: Change[]): Promise<UndoEntry> {
    this.db.writeGuard();
    const entry = await this.db.transaction(
      'rw',
      [
        this.db.tasks,
        this.db.expenses,
        this.db.incomes,
        this.db.monthlyBudgets,
        this.db.notes,
        this.db.settings,
        this.db.outbox,
        this.db.undoEntries,
        this.db.localState,
      ],
      async () => {
        const images: Image[] = [];
        for (const change of changes) {
          const table = this.db.records(change.table);
          const id = change.id ?? createId();
          const before = await table.get(id);
          if (
            change.id &&
            !before &&
            !(change.table === 'monthlyBudgets' && change.expectedRev === 0 && !change.remove)
          )
            throw new Error('Bản ghi gốc không còn tồn tại. Nội dung đang nhập vẫn được giữ lại.');
          if (change.expectedRev !== undefined && (before?.rev ?? 0) !== change.expectedRev)
            throw new Error(
              'Bản ghi đã thay đổi từ khi mở. Nội dung đang nhập vẫn được giữ lại; mở lại bản mới nhất hoặc lưu thành bản mới.',
            );
          if (images.some((image) => image.table === change.table && image.id === id))
            throw new Error('Một nhóm chỉ được thay đổi mỗi bản ghi một lần.');
          let after: RecordValue | undefined;
          if (change.remove) {
            await table.delete(id);
          } else {
            const timestamp = this.clock().toISOString();
            after = validate(change.table, {
              ...before,
              ...change.patch,
              id,
              createdAt: before?.createdAt ?? timestamp,
              updatedAt: timestamp,
              rev: (before?.rev ?? 0) + 1,
            });
            await table.put(after);
          }
          images.push({ table: change.table, id, before, after });
        }
        const result = { id: createId(), at: this.clock().toISOString(), images, dataRev: await this.db.advance() };
        await trackNoteChanges(this.db, images, result.at);
        await this.persist(result);
        return result;
      },
    );
    this.history.unshift(entry);
    this.history.splice(20);
    return entry;
  }
  async undo(id: string): Promise<void> {
    this.db.writeGuard();
    await this.db.transaction(
      'rw',
      [
        this.db.tasks,
        this.db.expenses,
        this.db.incomes,
        this.db.monthlyBudgets,
        this.db.notes,
        this.db.settings,
        this.db.outbox,
        this.db.undoEntries,
        this.db.localState,
      ],
      async () => {
        // Re-read under the write lock. A second tab may have undone or evicted this entry.
        const entry = await this.db.undoEntries.get(id);
        if (!entry) throw new Error('Hoàn tác đã hết hiệu lực.');
        if (entry.dataRev < (await this.db.revision('lastRestoreRev')))
          throw new Error('Dữ liệu đã khôi phục. Hoàn tác cũ đã hết hiệu lực.');
        for (const image of entry.images) {
          const current = await this.db.records(image.table).get(image.id);
          if (image.after ? current?.rev !== image.after.rev : current !== undefined) {
            throw new Error('Bản ghi đã thay đổi. Không thể hoàn tác thay đổi cũ.');
          }
        }
        const inverse: Image[] = [];
        for (const image of entry.images) {
          const table = this.db.records(image.table);
          const current = await table.get(image.id);
          const restored = image.before
            ? {
                ...image.before,
                rev: (image.after?.rev ?? image.before.rev) + 1,
                updatedAt: this.clock().toISOString(),
              }
            : image.table === 'monthlyBudgets' && current && 'cap' in current
              ? { ...current, cap: 0, rev: current.rev + 1, updatedAt: this.clock().toISOString() }
              : undefined;
          if (!restored) await table.delete(image.id);
          else await table.put(restored!);
          inverse.push({ table: image.table, id: image.id, before: current, after: restored });
        }
        await trackNoteChanges(this.db, inverse, this.clock().toISOString());
        const dataRev = await this.db.advance();
        if (this.db.accountId)
          await this.db.outbox.add({
            id: createId(),
            sequence: dataRev,
            images: inverse,
            state: 'pending',
          });
        await this.db.undoEntries.delete(entry.id);
      },
    );
    const index = this.history.findIndex(item => item.id === id);
    if (index >= 0) this.history.splice(index, 1);
  }
  private async persist(entry: UndoEntry): Promise<void> {
    if (this.db.accountId) await this.db.outbox.add({
      id: entry.id,
      sequence: entry.dataRev,
      images: entry.images,
      state: 'pending',
    });
    await this.db.undoEntries.add(entry);
    const old = await this.db.undoEntries.orderBy('dataRev').reverse().offset(20).primaryKeys();
    await this.db.undoEntries.bulkDelete(old);
  }
}
