import { ClockService } from './clock.service';
import { Injectable, computed, effect, signal, DestroyRef, inject } from '@angular/core';
import { formatDate, shiftDate, weekStart, dayOfWeek } from '../../core/lib/date';
import { dateSchema } from '../../core/db/schemas';
import { today, watchLocalDay } from '../../core/lib/time';

@Injectable({ providedIn: 'root' })
export class CalendarState {
  private readonly clock = inject(ClockService).now;
  private readonly currentDay = signal(today(this.clock));
  readonly today = this.currentDay.asReadonly();
  readonly wide = signal(window.innerWidth >= 1024);
  readonly selectedDate = signal(this.today());
  readonly week = signal(weekStart(this.today()));
  readonly days = computed(() =>
    Array.from({ length: 7 }, (_, index) => shiftDate(this.week(), index)),
  );
  readonly slots = computed(() => this.days().map(date => ({ id: dayOfWeek(date), date })));
  readonly range = computed(() => {
    const first = formatDate(this.week());
    const last = formatDate(this.days()[6]);
    return first.slice(0, 5) + '–' + last;
  });
  private readonly dayWatch = watchLocalDay(this.clock, (day) => {
    const previous = this.today();
    if (day === previous) return;
    this.currentDay.set(day);
    if (this.selectedDate() === previous) this.selectToday();
  });
  constructor() {
    const resize = () => this.wide.set(window.innerWidth >= 1024);
    const visibility = () => {
      if (document.visibilityState === 'visible') this.dayWatch.refresh();
    };
    window.addEventListener('resize', resize);
    window.addEventListener('focus', this.dayWatch.refresh);
    document.addEventListener('visibilitychange', visibility);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('focus', this.dayWatch.refresh);
      document.removeEventListener('visibilitychange', visibility);
      this.dayWatch.stop();
    });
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
    const day = this.today();
    this.selectedDate.set(this.days().includes(day) ? day : next);
  }
  goToday(): void {
    this.dayWatch.refresh();
    this.selectToday();
  }
  private selectToday(): void {
    const day = this.today();
    this.week.set(weekStart(day));
    this.selectedDate.set(day);
  }
}
