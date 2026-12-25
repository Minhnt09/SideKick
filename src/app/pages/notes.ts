import { noteText } from '../../core/lib/note-content';
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  viewChild,
  ElementRef,
  afterNextRender,
  afterEveryRender,
  DestroyRef,
} from '@angular/core';
import { preference } from '../services/view-preferences';
import { Workspace } from '../workspace';
import { FormsModule } from '@angular/forms';
import { Autofocus } from '../components/autofocus';
import { today } from '../../core/lib/time';
import { formatDate } from '../../core/lib/date';
import { searchNotes } from '../../core/db/queries';
import type { Note } from '../../core/db/schemas';

import { NoteEditor } from './note-editor';
@Component({
  imports: [FormsModule, Autofocus, NoteEditor],
  templateUrl: './notes.html',
  host: { '(document:visibilitychange)': 'onVisibilityChange()' },
})
export class NotesPage {
  readonly noteText = noteText;
  private automaticTitle(body: string) {
    return noteText(body).trim().split('\n')[0].slice(0,120) || 'Ghi chú';
  }
  readonly state = inject(Workspace);
  private timer?: ReturnType<typeof setTimeout>;
  private deadline?: ReturnType<typeof setTimeout>;
  private stopTimers() {
    clearTimeout(this.timer);
    clearTimeout(this.deadline);
    this.deadline = undefined;
  }
  private pendingSave?: Promise<void>;
  readonly deleting = signal(false);
  readonly draftPreview = computed<Note | undefined>(() => {
    if (!this.state.editing() || this.state.formScreen() !== 'Note') return;
    const { title, body } = this.state.draft.value();
    if (!title.trim() && !body.trim()) return;
    const saved = this.state.service.data().notes.find((note) => note.id === this.state.id);
    if (this.state.id && !saved && !this.state.hasChanges()) return;
    const now = this.state.service.clock.now().toISOString();
    return {
      id: this.state.id ?? 'note-live-draft',
      title: title.trim() || this.automaticTitle(body),
      body,
      createdAt: saved?.createdAt ?? now,
      updatedAt: saved?.updatedAt ?? now,
      rev: saved?.rev ?? 0,
    };
  });
  private seenId?: string;
  readonly pins = preference('pinned-notes');
  async exitWriting() {
    await this.flush();
    if (!this.state.error()) this.state.closeNote();
  }
  onVisibilityChange() {
    if (document.hidden && !this.state.error()) void this.flush();
  }
  readonly sort = signal('updated');
  readonly selecting = signal(false);
  readonly selected = signal(new Set<string>());
  readonly pendingDelete = signal<Note[]>([]);
  readonly deleteDialog = viewChild<ElementRef<HTMLDialogElement>>('deleteDialog');
  readonly notes = computed(() => {
    const draft = this.draftPreview();
    const saved = this.state.service.data().notes;
    const rows = draft ? saved.filter((note) => note.id !== draft.id) : saved;
    const notes = searchNotes(draft ? [draft, ...rows] : rows, this.state.query());
    if (this.sort() === 'title')
      notes.sort((a, b) => a.title.localeCompare(b.title, 'vi') || a.id.localeCompare(b.id));
    return notes.sort((a,b) => Number(!!this.pins.get(b.id)) - Number(!!this.pins.get(a.id)));
  });
  readonly selectedNotes = computed(() =>
    this.notes().filter((note) => note.rev > 0 && this.selected().has(note.id)),
  );
  readonly allSelected = computed(
    () =>
      this.notes().some((note) => note.rev > 0) &&
      this.selectedNotes().length === this.notes().filter((note) => note.rev > 0).length,
  );
  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopTimers());
    afterNextRender(() => {
      if (!this.state.guest() && !this.state.editing()) {
        const draft = this.state.draft.value();
        if (
          this.state.draft.pending() &&
          draft.screen === 'Note' &&
          (draft.title.trim() || draft.body.trim())
        )
          void this.state.resumeDraft().then(() => this.changed());
        else if (
          this.state.calendar.wide() &&
          (!this.state.draft.pending() || draft.screen === 'Note')
        )
          this.state.requestNote();
      }
    });
    let previousEditor: string | undefined;
    afterEveryRender(() => {
      const editor =
        this.state.editing() && this.state.formScreen() === 'Note'
          ? (this.state.id ?? 'new')
          : undefined;
      if (!this.state.calendar.wide() && editor && editor !== previousEditor)
        document.querySelector('.note-editor')?.scrollIntoView({ block: 'start' });
      if (!editor && previousEditor && this.returnPosition) {
        const { top, id } = this.returnPosition;
        this.returnPosition = undefined;
        if (!this.state.calendar.wide()) {
          const index = this.notes().findIndex(note => note.id === id);
          const card = document.querySelectorAll<HTMLElement>('.notes-sidebar .note-open')[index];
          window.scrollTo(0, top);
          card?.focus({ preventScroll: true });
          const rect = card?.getBoundingClientRect();
          if (rect && (rect.top < 0 || rect.bottom > innerHeight - 80))
            card?.scrollIntoView({ block: 'center' });
        }
      }
      previousEditor = editor;
    });
    effect(() => {
      const id = this.state.id;
      if (!this.state.editing() || this.state.formScreen() !== 'Note' || !id) {
        this.seenId = undefined;
        return;
      }
      const exists = this.state.service.data().notes.some((note) => note.id === id);
      if (exists) this.seenId = id;
      else if (this.seenId === id && !this.state.hasChanges() && !this.state.busy()) {
        this.state.cancel();
        this.state.notice.set('Ghi chú đã bị xóa trên thiết bị khác.');
        this.seenId = undefined;
      }
    });
    effect(() => {
      // Resume after cancelling any leave/delete guard, including Escape.
      if (
        !this.state.error() &&
        !this.state.busy() &&
        !this.deleting() &&
        !this.state.noteAction() &&
        !this.state.leaveFor() &&
        this.state.hasChanges()
      )
        this.changed();
    });
    effect(() => {
      this.state.service.scope();
      this.stopTimers();
      this.selected.set(new Set());
      this.selecting.set(false);
      this.pendingDelete.set([]);
      this.deleting.set(false);
      this.deleteDialog()?.nativeElement.close();
    });
  }
  enter(event: Event): void {
    if (event instanceof KeyboardEvent && event.isComposing) return;
    event.preventDefault();
    void this.flush();
  }
  changed(): void {
    this.state.error.set('');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      void this.flush();
    }, 650);
    this.deadline ??= setTimeout(() => void this.flush(), 3000);
  }
  async flush(): Promise<void> {
    this.stopTimers();
    if (this.deleting() || this.state.noteAction() || this.state.leaveFor()) return;
    if (this.pendingSave) {
      await this.pendingSave;
      if (this.state.error()) return;
      return this.flush();
    }
    if (!this.state.editing() || this.state.formScreen() !== 'Note' || !this.state.hasChanges())
      return;
    if (!this.state.title.trim() && !this.state.body.trim()) return;
    if (!this.state.title.trim())
      this.state.title = this.automaticTitle(this.state.body);
    this.pendingSave = this.state.save(true);
    try {
      await this.pendingSave;
    } finally {
      this.pendingSave = undefined;
    }
  }
  async saveCopy(): Promise<void> {
    this.stopTimers();
    if (this.state.busy() || this.pendingSave || this.state.guest()) return;
    const scope = this.state.service.scope();
    const { id, expectedRev } = this.state.draft.value();
    if (!id || !this.state.editing()) return;
    this.state.id = undefined;
    this.state.draft.set('expectedRev', undefined);
    if (!this.state.title.trim())
      this.state.title = this.automaticTitle(this.state.body);
    await this.state.save(true);
    if (scope !== this.state.service.scope()) return;
    if (this.state.error()) {
      this.state.id = id;
      this.state.draft.set('expectedRev', expectedRev);
    }
  }
  async newNote(): Promise<void> {
    await this.flush();
    if (this.state.error()) return;
    this.query('');
    this.state.requestNote();
  }
  private returnPosition?: { top: number; id: string };
  selectCard(note: Note): void {
    if (!this.state.calendar.wide()) this.returnPosition = { top: window.scrollY, id: note.id };
    void this.openNote(note);
  }
  async openNote(note: Note): Promise<void> {
    if (note.rev === 0 || (note.id === this.draftPreview()?.id && this.state.editing())) return;
    await this.flush();
    if (!this.state.error()) this.state.requestNote(note);
  }
  query(value: string): void {
    this.state.query.set(value);
    this.selected.set(new Set());
  }
  toggle(id: string): void {
    this.selected.update((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  toggleAll(): void {
    this.selected.set(
      this.allSelected()
        ? new Set()
        : new Set(
            this.notes()
              .filter((note) => note.rev > 0)
              .map((note) => note.id),
          ),
    );
  }
  toggleSelection(): void {
    this.selecting.update((value) => !value);
    this.selected.set(new Set());
  }
  askDelete(rows: Note[]): void {
    if (!rows.length) return;
    this.stopTimers();
    this.deleting.set(true);
    this.pendingDelete.set(rows);
    this.deleteDialog()?.nativeElement.showModal();
  }
  cancelDelete(): void {
    this.deleteDialog()?.nativeElement.close();
    this.pendingDelete.set([]);
    this.deleting.set(false);
  }
  confirmDelete(): void {
    const ids = new Set(this.pendingDelete().map((note) => note.id));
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
      this.state.noteAction.set(() => {
        void action();
      });
    else void action();
    this.deleting.set(false);
  }
  updated(value: string): string {
    const date = new Date(value);
    return (
      formatDate(today(() => date)) +
      ' ' +
      new Intl.DateTimeFormat('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(date)
    );
  }
}
