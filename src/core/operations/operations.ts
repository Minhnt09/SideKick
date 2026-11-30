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
export type UndoEntry = { id: string; dataRev: number; images: Image[] };
export class Operations {
  readonly history: UndoEntry[] = [];
  constructor(
    readonly db: Database,
    readonly clock: Clock,
  ) {}
  async applyBatch(changes: Change[]): Promise<UndoEntry> {
    const entry = await this.db.transaction(
      'rw',
      this.db.tasks,
      this.db.expenses,
      this.db.notes,
      this.db.settings,
      async () => {
        const images: Image[] = [];
        for (const change of changes) {
          const table = this.db.records(change.table);
          const id = change.id ?? createId();
          const before = await table.get(id);
          if (change.expectedRev !== undefined && before?.rev !== change.expectedRev)
            throw new Error('Bản ghi đã thay đổi trong lúc kéo. Thử lại từ vị trí mới.');
          if (change.id && !before) throw new Error('Bản ghi đã bị xóa. Tải lại danh sách.');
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
        return { id: createId(), images, dataRev: await this.db.advance() };
      },
    );
    this.history.unshift(entry);
    this.history.splice(20);
    return entry;
  }
  async undo(id: string): Promise<void> {
    const entry = this.history.find((item) => item.id === id);
    if (!entry) throw new Error('Hoàn tác đã hết hiệu lực.');
    await this.db.transaction(
      'rw',
      this.db.tasks,
      this.db.expenses,
      this.db.notes,
      this.db.settings,
      async () => {
        if (entry.dataRev < (await this.db.revision('lastRestoreRev')))
          throw new Error('Dữ liệu đã khôi phục. Hoàn tác cũ đã hết hiệu lực.');
        for (const image of entry.images) {
          const current = await this.db.records(image.table).get(image.id);
          if (image.after ? current?.rev !== image.after.rev : current !== undefined) {
            throw new Error('Bản ghi đã thay đổi. Không thể hoàn tác thay đổi cũ.');
          }
        }
        for (const image of entry.images) {
          const table = this.db.records(image.table);
          if (!image.before) await table.delete(image.id);
          else
            await table.put({
              ...image.before,
              rev: (image.after?.rev ?? image.before.rev) + 1,
              updatedAt: this.clock().toISOString(),
            });
        }
        await this.db.advance();
      },
    );
    this.history.splice(this.history.indexOf(entry), 1);
  }
}
