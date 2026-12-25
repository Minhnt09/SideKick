import { NotePhoto } from './note-photo';
import {
  Component,
  ElementRef,
  computed,
  inject,
  output,
  signal,
  afterEveryRender,
  DestroyRef,
} from '@angular/core';
import { Workspace } from '../workspace';
import { readNote, writeNote, noteLimit, type Grid, type Part } from '../../core/lib/note-content';
import { compressImage } from './note-image';

@Component({
  selector: 'app-note-editor',
  imports: [NotePhoto],
  templateUrl: './note-editor.html',
})
export class NoteEditor {
  readonly state = inject(Workspace);
  readonly changed = output<void>();
  readonly parts = computed(() => readNote(this.state.body));
  readonly loading = signal(false);
  readonly message = signal('');
  readonly limit = noteLimit;
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private destroy = inject(DestroyRef);
  private cursor?: { version: number; index: number; pos: number };
  private focusNext?: string;
  private version = -1;
  active = { index: -1, row: 0, col: 0 };

  constructor() {
    afterEveryRender(() => {
      if (this.version !== this.state.editorVersion) {
        this.version = this.state.editorVersion;
        this.message.set('');
        this.active = { index: -1, row: 0, col: 0 };
        this.focusNext = undefined;
      }
      if (this.focusNext) {
        const field = this.host.querySelector<HTMLTextAreaElement>(this.focusNext);
        this.focusNext = undefined;
        field?.focus();
        field?.setSelectionRange(0, 0);
      }
    });
  }

  private commit(parts: Part[]) {
    const body = writeNote(parts);
    if (body.length > noteLimit || parts.length > 101) {
      this.message.set(
        parts.length > 101
          ? 'Tối đa 50 khối trong một ghi chú.'
          : 'Ghi chú đã đầy. Hãy bớt nội dung hoặc ảnh trước khi thêm.',
      );
      return false;
    }
    this.message.set('');
    this.state.body = body;
    this.changed.emit();
    return true;
  }

  remember(index: number, field: HTMLTextAreaElement) {
    this.cursor = { version: this.state.editorVersion, index, pos: field.selectionEnd };
  }

  edit(index: number, field: HTMLTextAreaElement, row = 0, col = 0) {
    const parts = [...this.parts()];
    const part = parts[index];
    let old: string;
    if (typeof part === 'string') {
      old = part;
      parts[index] = field.value;
      this.remember(index, field);
    } else if (part.kind !== 'image') {
      old = part.rows[row][col];
      const rows = part.rows.map((r) => r.slice());
      rows[row][col] = field.value;
      parts[index] = { ...part, rows };
    } else return;
    if (!this.commit(parts)) field.value = old;
  }

  private insert(block: Exclude<Part, string>) {
    const parts = [...this.parts()];
    const cursor = this.cursor?.version === this.state.editorVersion ? this.cursor : undefined;
    const i = cursor?.index ?? parts.length - 1;
    const text = parts[i];
    if (typeof text !== 'string') return;
    const pos = cursor?.pos ?? text.length;
    parts.splice(i, 1, text.slice(0, pos), block, text.slice(pos));
    if (this.commit(parts)) {
      this.cursor = { version: this.state.editorVersion, index: i + 2, pos: 0 };
      this.focusNext =
        block.kind === 'image' ? '#paragraph-' + (i + 2) : '#cell-' + (i + 1) + '-0-0';
    }
  }

  add(kind: Grid['kind']) {
    this.insert({
      kind,
      rows:
        kind === 'table'
          ? [
              ['', ''],
              ['', ''],
            ]
          : [['', '']],
    });
  }
  cell(index: number, row: number, col: number) {
    this.active = { index, row, col };
    this.cursor = { version: this.state.editorVersion, index: index + 1, pos: 0 };
  }
  changeGrid(i: number, axis: 'row' | 'col', delta: number) {
    const parts = [...this.parts()];
    const grid = parts[i];
    if (typeof grid === 'string' || grid.kind === 'image') return;
    const rows = grid.rows.map((row) => row.slice());
    const isRow = axis === 'row';
    const count = isRow ? rows.length : rows[0].length;
    const at = this.active.index === i ? Math.min(count - 1, this.active[axis]) : count - 1;
    if (delta < 0) {
      const removed = isRow ? rows[at] : rows.map((row) => row[at]);
      if (
        removed.some(Boolean) &&
        !confirm('Xóa ' + (isRow ? 'hàng' : 'cột') + ' này cùng nội dung bên trong?')
      )
        return;
    }
    if (isRow) {
      if (delta > 0)
        rows.splice(
          at + 1,
          0,
          rows[0].map(() => ''),
        );
      else rows.splice(at, 1);
    } else
      for (const row of rows) {
        if (delta > 0) row.splice(at + 1, 0, '');
        else row.splice(at, 1);
      }
    parts[i] = { ...grid, rows };
    if (this.commit(parts)) {
      const target = delta > 0 ? at + 1 : Math.max(0, at - 1);
      this.focusNext = '#cell-' + i + '-' + (isRow ? target : 0) + '-' + (isRow ? 0 : target);
    }
  }

  resize(i: number, width: number) {
    const parts = [...this.parts()];
    const image = parts[i];
    if(typeof image === 'string' || image.kind !== 'image') return;
    parts[i] = {...image,width};
    this.commit(parts);
  }

  remove(i: number) {
    const parts = [...this.parts()];
    const block = parts[i];
    if (typeof block === 'string') return;
    if (
      block.kind !== 'image' && block.rows.flat().some(Boolean) &&
      !confirm('Xóa khối này khỏi ghi chú?')
    )
      return;
    const before = String(parts[i - 1]),
      after = String(parts[i + 1]);
    parts.splice(i - 1, 3, before + (before && after ? '\n' : '') + after);
    if (this.commit(parts)) {
      this.cursor = undefined;
      this.active = { index: -1, row: 0, col: 0 };
    }
  }

  paste(event: ClipboardEvent) {
    const clipboard = event.clipboardData;
    if (!clipboard) return;
    const file =
      Array.from(clipboard.files).find((f) => f.type.startsWith('image/')) ??
      Array.from(clipboard.items)
        .find((item) => item.type.startsWith('image/'))
        ?.getAsFile();
    if (!file) return;
    event.preventDefault();
    const el = event.target;
    if (el instanceof HTMLTextAreaElement && el.dataset['paragraph'])
      this.remember(Number(el.dataset['paragraph']), el);
    void this.upload(file);
  }
  async upload(file?: File) {
    if (!file || this.loading()) return;
    const version = this.state.editorVersion;
    const scope = this.state.service.scope();
    const current = () =>
      !this.destroy.destroyed &&
      this.state.editing() &&
      version === this.state.editorVersion &&
      scope === this.state.service.scope();
    this.loading.set(true);
    this.message.set('');
    try {
      const src = await compressImage(
        file,
        Math.min(30000, noteLimit - this.state.body.length - 512),
      );
      if (current()) this.insert({ kind: 'image', src });
    } catch (e) {
      if (current()) this.message.set(e instanceof Error ? e.message : 'Không đọc được ảnh.');
    } finally {
      this.loading.set(false);
    }
  }
}
