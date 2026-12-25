import { Component, ElementRef, computed, inject, signal, viewChild, effect } from '@angular/core';
import { Workspace } from '../workspace';
import { decode } from '../../core/sync/transport';
import { readNote, noteText } from '../../core/lib/note-content';
import {
  localTrash,
  changeLocalTrash,
  forgetNotes,
  type DeletedNote,
} from '../../core/operations/note-trash';
import type { Note } from '../../core/db/schemas';
import { NotePhoto } from './note-photo';

@Component({ selector: 'app-note-trash', imports: [NotePhoto], templateUrl: './note-trash.html' })
export class NoteTrash {
  readonly state = inject(Workspace);
  readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('bin');
  readonly items = signal<DeletedNote[]>([]);
  readonly selected = signal<DeletedNote | undefined>(undefined);
  readonly content = computed(() => readNote(this.selected()?.row.body ?? ''));
  readonly busy = signal(false);
  readonly error = signal('');
  readonly noteText = noteText;
  readonly stateDate = Date.parse;
  readonly date = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  private generation = 0;
  constructor() {
    effect(() => {
      this.state.service.scope();
      this.close();
      this.dialog().nativeElement.close();
    });
  }
  close() {
    this.generation++;
    this.items.set([]);
    this.selected.set(undefined);
    this.busy.set(false);
    this.error.set('');
  }
  async show() {
    const service = this.state.service,
      db = service.db;
    this.close();
    const generation = this.generation;
    this.dialog().nativeElement.showModal();
    this.busy.set(true);
    try {
      if (!db.accountId) {
        const rows = await localTrash(db, service.clock.now());
        if (generation === this.generation) this.items.set(rows);
        return;
      }
      await service.sync();
      if (generation !== this.generation) return;
      if (!navigator.onLine || service.status() !== 'synced') throw Error();
      const entries: DeletedNote[] = [];
      let cursor: { before_time: string; before_token: string } | undefined;
      while (generation === this.generation) {
        const client = service.auth.client;
        if (!client) throw Error();
        const { data, error } = await client.rpc('trash_list', cursor ?? {});
        if (error || !Array.isArray(data)) throw Error();
        for (const item of data) {
          if (item.kind === 'notes')
            entries.push({
              at: item.at,
              token: item.token,
              row: decode('notes', item.row) as Note,
            });
        }
        if (data.length < 25) break;
        const last = data.at(-1);
        cursor = { before_time: last.at, before_token: last.token };
      }
      if (generation === this.generation) this.items.set(entries);
    } catch {
      if (generation === this.generation)
        this.error.set('Không tải được thùng rác. Kiểm tra kết nối và đồng bộ rồi mở lại.');
    } finally {
      if (generation === this.generation) this.busy.set(false);
    }
  }
  async change(action: 'restore' | 'purge' | 'empty') {
    const item = this.selected();
    const rows = action === 'empty' ? this.items() : item ? [item] : [];
    if (this.busy() || !rows.length) return;
    const restore = action === 'restore';
    if (
      !restore &&
      !confirm(
        action === 'empty'
          ? 'Xóa vĩnh viễn ' + rows.length + ' ghi chú trong thùng rác? Không thể hoàn tác.'
          : 'Xóa vĩnh viễn “' + item?.row.title + '”? Không thể hoàn tác.',
      )
    )
      return;
    const service = this.state.service,
      db = service.db,
      generation = this.generation;
    this.busy.set(true);
    this.error.set('');
    const ids = new Set(rows.map((row) => row.row.id));
    try {
      db.writeGuard();
      if (db.accountId) {
        await service.sync();
        if (generation !== this.generation) return;
        if (!navigator.onLine || service.status() !== 'synced' || (await db.outbox.count()))
          throw Error();
        const client = service.auth.client;
        if (generation !== this.generation || !client) return;
        const result = restore
          ? await client.rpc('trash_restore', { item: rows[0].token })
          : await client.rpc('note_trash_purge', { items: rows.map((row) => row.token) });
        if (result.error || result.data !== (restore ? true : rows.length)) throw Error();
        await db.transaction('rw', db.undoEntries, () => forgetNotes(db, ids));
        if (restore && generation === this.generation) await service.sync();
      } else await changeLocalTrash(db, rows, restore, service.clock.now());
      if (generation !== this.generation) return;
      const entry = this.state.undoEntry();
      if (entry?.images.some((image) => image.table === 'notes' && ids.has(image.id)))
        this.state.undoEntry.set(undefined);
      const history = service.operations.history;
      history.splice(
        0,
        history.length,
        ...(await db.undoEntries.orderBy('dataRev').reverse().toArray()),
      );
      if (generation !== this.generation) return;
      this.items.update((old) => old.filter((row) => !ids.has(row.row.id)));
      this.selected.set(undefined);
    } catch {
      if (generation === this.generation)
        this.error.set('Chưa xác nhận được kết quả. Hãy mở lại thùng rác để kiểm tra.');
    } finally {
      if (generation === this.generation) this.busy.set(false);
    }
  }
}
