import { Injectable, computed, effect, signal } from '@angular/core';
import { formatDate, shiftDate, weekStart } from '../../core/lib/date';
import { dateSchema } from '../../core/db/schemas';
import { today } from '../../core/lib/time';

@Injectable({ providedIn: 'root' })
export class CalendarState {
  readonly today = today();
  readonly selectedDate = signal(this.today);
  readonly week = signal(weekStart(this.today));
  readonly days = computed(() =>
    Array.from({ length: 7 }, (_, index) => shiftDate(this.week(), index)),
  );
  readonly range = computed(() => {
    const first = formatDate(this.week());
    const last = formatDate(this.days()[6]);
    return first.slice(0, 5) + '–' + last;
  });
  constructor() {
    effect(() => {
      const date = this.selectedDate();
      if (dateSchema.safeParse(date).success && !this.days().includes(date))
        this.week.set(weekStart(date));
    });
  }
  select(date: string): void {
    this.selectedDate.set(date);
  }
  changeWeek(offset: number): void {
    const next = shiftDate(this.week(), offset);
    this.week.set(next);
    this.selectedDate.set(this.days().includes(this.today) ? this.today : next);
  }
  goToday(): void {
    this.week.set(weekStart(this.today));
    this.selectedDate.set(this.today);
  }
}
