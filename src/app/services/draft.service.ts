import { ClockService } from './clock.service';
import { Injectable, signal, inject } from '@angular/core';
import { type Task, type Expense } from '../../core/db/schemas';
import { today } from '../../core/lib/time';
export type Draft = {
  id?: string;
  title: string;
  body: string;
  date: string;
  start: string;
  end: string;
  color: Task['color'];
  category: Expense['category'];
  amount: number;
  scheduled: boolean;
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
  set<K extends keyof Draft>(key: K, value: Draft[K]): void {
    this.value.update((draft) => ({ ...draft, [key]: value }));
  }
}
