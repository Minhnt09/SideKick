import { Component, computed, effect, inject, signal, viewChild, ElementRef } from '@angular/core';
import { Workspace } from '../workspace';
import { FormsModule } from '@angular/forms';
import { Autofocus } from '../components/autofocus';
import { today } from '../../core/lib/time';
import { formatDate } from '../../core/lib/date';
import { searchNotes } from '../../core/db/queries';
import type { Note } from '../../core/db/schemas';

@Component({ imports: [FormsModule, Autofocus], templateUrl: './notes.html' })
export class NotesPage {
  readonly state = inject(Workspace);
  readonly sort = signal('updated');
  readonly selecting = signal(false);
  readonly selected = signal(new Set<string>());
  readonly pendingDelete = signal<Note[]>([]);
  readonly deleteDialog = viewChild<ElementRef<HTMLDialogElement>>('deleteDialog');
  readonly notes = computed(() => {
    const notes = searchNotes(this.state.service.data().notes, this.state.query());
    return this.sort() === 'title'
      ? notes.sort((a, b) => a.title.localeCompare(b.title, 'vi') || a.id.localeCompare(b.id))
      : notes;
  });
  readonly selectedNotes = computed(() => this.notes().filter(note => this.selected().has(note.id)));
  readonly allSelected = computed(() => this.notes().length > 0 && this.selectedNotes().length === this.notes().length);
  readonly words = computed(() => this.state.draft.value().body.trim().split(/\s+/).filter(Boolean).length);
  readonly templates = [
    { name: 'Ý tưởng', title: '', body: 'Ý tưởng\n\nVì sao đáng làm?\n\nBước tiếp theo\n' },
    { name: 'Ghi nhớ', title: '', body: 'Thông tin cần nhớ\n\nChi tiết\n\nNguồn / liên kết\n' },
    { name: 'Danh sách', title: '', body: '☐ Việc đầu tiên\n☐ \n☐ ' },
  ];
  constructor() {
    effect(() => {
      this.state.service.scope();
      this.selected.set(new Set());
      this.selecting.set(false);
      this.pendingDelete.set([]);
      this.deleteDialog()?.nativeElement.close();
    });
  }
  query(value: string): void {
    this.state.query.set(value);
    this.selected.set(new Set());
  }
  toggle(id: string): void {
    this.selected.update(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  toggleAll(): void {
    this.selected.set(this.allSelected() ? new Set() : new Set(this.notes().map(note => note.id)));
  }
  toggleSelection(): void {
    this.selecting.update(value => !value);
    this.selected.set(new Set());
  }
  askDelete(rows: Note[]): void {
    if (!rows.length) return;
    this.pendingDelete.set(rows);
    this.deleteDialog()?.nativeElement.showModal();
  }
  confirmDelete(): void {
    const ids = new Set(this.pendingDelete().map(note => note.id));
    this.deleteDialog()?.nativeElement.close();
    const action = async () => {
      const scope = this.state.service.scope();
      const rows = await this.state.service.db.notes.bulkGet([...ids]);
      if (scope !== this.state.service.scope()) return;
      await this.state.removeNotes(rows.filter((note): note is Note => !!note));
      if (!this.state.error()) {
        this.selected.set(new Set());
        this.selecting.set(false);
      }
    };
    if (this.state.hasChanges() && ids.has(this.state.id ?? ''))
      this.state.noteAction.set(() => { void action(); });
    else void action();
  }
  updated(value: string): string {
    const date = new Date(value);
    return formatDate(today(() => date)) + ' ' + new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit', minute: '2-digit', hour12: false,
    }).format(date);
  }
}
