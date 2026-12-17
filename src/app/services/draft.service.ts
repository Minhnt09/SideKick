import { ClockService } from './clock.service';
import { Injectable, signal, inject } from '@angular/core';
import { type Task, type Expense, type Income } from '../../core/db/schemas';
import { today } from '../../core/lib/time';
export type Draft = {
  id?: string;
  expectedRev?: number;
  screen?: 'Việc có lịch' | 'Chưa xếp lịch' | 'Chi tiêu' | 'Note' | 'Sao lưu';
  title: string;
  body: string;
  date: string;
  start: string;
  end: string;
  color: Task['color'];
  source?:Income['source'];
  category: Expense['category'];
  amount: number;
  scheduled: boolean;
  board?: Pick<Task,'job'|'priority'|'stage'|'progress'|'due'|'focusDay'>;
};
@Injectable({ providedIn: 'root' })
export class DraftService {
  readonly value = signal<Draft>({
    title: '',
    body: '',
    date: today(inject(ClockService).now),
    start: '09:00',
    end: '10:00',
    color: 'blue',
    category: 'other',
    amount: 1,
    scheduled: false,
  });
  readonly pending = signal(false);
  private scope = 'local';
  private initial = { ...this.value() };
  switchScope(scope: string): void {
    this.scope = scope;
    try {
      const saved = scope === 'signed-out' ? null : localStorage.getItem('sidekick-draft-' + scope);
      this.pending.set(!!saved);
      this.value.set(saved ? { ...this.initial, ...JSON.parse(saved) } : { ...this.initial });
    } catch {
      this.pending.set(false);
      this.value.set({ ...this.initial });
    }
  }
  markSaved(): void {
    this.pending.set(false);
    try {
      localStorage.removeItem('sidekick-draft-' + this.scope);
    } catch {
      /* In-memory state is still cleared. */
    }
  }
  discard(): void {
    this.markSaved();
    this.value.set({ ...this.initial });
  }
  set<K extends keyof Draft>(key: K, value: Draft[K]): void {
    if (this.scope === 'signed-out') return;
    this.pending.set(true);
    this.value.update((draft) => ({ ...draft, [key]: value }));
    try {
      localStorage.setItem('sidekick-draft-' + this.scope, JSON.stringify(this.value()));
    } catch {
      /* Form remains in memory when storage is full. */
    }
  }
}
