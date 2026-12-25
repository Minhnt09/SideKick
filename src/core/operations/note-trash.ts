import type { Database } from '../db/database';
import type { Note } from '../db/schemas';
import type { UndoEntry } from './operations';
import { createId } from '../lib/id';

export type DeletedNote = { token: string; at: string; row: Note };
const prefix = 'note-trash:';
const lifetime = 30 * 86400000;

// Called inside the same transaction as the note write. Accounts use server snapshots.
export async function trackNoteChanges(db: Database, images: UndoEntry['images'], at: string) {
  if (db.accountId) return;
  for (const image of images) {
    if (image.table !== 'notes') continue;
    const key = prefix + image.id;
    if (!image.after && image.before)
      await db.localState.put({ key, value: { token: createId(), at, row: image.before } });
    else if (!image.before) await db.localState.delete(key);
  }
}

export async function localTrash(db: Database, now: Date): Promise<DeletedNote[]> {
  return db.transaction('rw', db.localState, db.notes, async () => {
    const entries = await db.localState.where('key').startsWith(prefix).toArray();
    const rows: DeletedNote[] = [];
    for (const entry of entries) {
      const item = entry.value as DeletedNote;
      if (now.getTime() - Date.parse(item.at) >= lifetime || (await db.notes.get(item.row.id)))
        await db.localState.delete(entry.key);
      else rows.push(item);
    }
    return rows.sort((a, b) => b.at.localeCompare(a.at));
  });
}

// Forget deleted versions as well as the delete command, retaining unrelated batch members.
export async function forgetNotes(db: Database, ids: Set<string>) {
  for (const entry of await db.undoEntries.toArray()) {
    const images = entry.images.filter((image) => image.table !== 'notes' || !ids.has(image.id));
    if (images.length === entry.images.length) continue;
    if (images.length) await db.undoEntries.put({ ...entry, images });
    else await db.undoEntries.delete(entry.id);
  }
}

export async function changeLocalTrash(
  db: Database,
  items: DeletedNote[],
  restore: boolean,
  now: Date,
) {
  db.writeGuard();
  if (db.accountId || (restore && items.length !== 1)) throw Error('Thao tác không hợp lệ.');
  await db.transaction('rw', db.notes, db.localState, db.settings, db.undoEntries, async () => {
    for (const { row, token } of items) {
      const key = prefix + row.id;
      const stored = (await db.localState.get(key))?.value as DeletedNote | undefined;
      if (
        !stored ||
        stored.token !== token ||
        (await db.notes.get(row.id)) ||
        (restore && now.getTime() - Date.parse(stored.at) >= lifetime)
      )
        throw Error('Thùng rác đã thay đổi. Hãy mở lại để kiểm tra.');
      if (restore)
        await db.notes.add({
          ...stored.row,
          rev: stored.row.rev + 1,
          updatedAt: now.toISOString(),
        });
      await db.localState.delete(key);
    }
    await forgetNotes(db, new Set(items.map((item) => item.row.id)));
    await db.advance();
  });
}
