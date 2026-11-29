import { layoutTasks } from '../../core/calendar/layout';
import { weekProgress } from '../../core/calendar/progress';
import {
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { CalendarState } from '../services/calendar-state.service';
import type { Task } from '../../core/db/schemas';
import { HOUR_HEIGHT, DAY_HEIGHT } from '../../core/calendar-view';
import { formatDate } from '../../core/lib/date';
import { formatTime } from '../../core/lib/time';

@Component({
  selector: 'app-calendar',
  standalone: true,
  templateUrl: './calendar.html',
})
export class Calendar {
  readonly state = inject(CalendarState);
  readonly tasks = input<Task[]>([]);
  readonly edit = output<Task>();
  readonly create = output<{ date: string; start: number }>();
  readonly showDay = output<string>();
  readonly progress = computed(() => weekProgress(this.tasks(), this.state.week()));
  readonly empty = computed(() =>
    this.state.wide()
      ? this.progress().total === 0
      : !this.tasks().some((task) => task.date === this.state.selectedDate()),
  );
  readonly toggle = output<Task>();
  readonly scroll = viewChild<ElementRef<HTMLElement>>('scroll');
  readonly hours = Array.from({ length: 25 }, (_, index) => index);
  readonly dayHeight = DAY_HEIGHT;
  readonly hourHeight = HOUR_HEIGHT;
  readonly time = formatTime;
  readonly date = formatDate;
  readonly placed = computed(() =>
    this.state.days().map((day) => {
      const rows = layoutTasks(
        this.tasks().filter((task) => task.date === day),
        this.state.wide() ? 3 : 2,
      );
      return {
        day,
        tasks: rows.filter((row) => !row.hidden).map((row) => ({ ...row.task, ...row })),
        groups: rows
          .filter((row) => row.groupFirst && row.hiddenCount > 0)
          .map((row) => ({
            id: row.groupId,
            top: Math.max(0, row.top - 44),
            hidden: row.hiddenCount,
          })),
      };
    }),
  );
  selectDay(day: string): void {
    this.state.select(day);
    this.showDay.emit(day);
  }
  blank(event: MouseEvent, day: string): void {
    const target = event.target as HTMLElement;
    if (target.closest('.calendar-task,.overlap-label')) return;
    const lane = target.closest<HTMLElement>('.calendar-lane');
    if (!lane) return;
    const rect = lane.getBoundingClientRect();
    const start = Math.min(
      1439,
      Math.max(0, Math.floor(((event.clientY - rect.top) / HOUR_HEIGHT) * 60)),
    );
    this.create.emit({ date: day, start });
  }
  constructor() {
    afterNextRender(() => {
      const element = this.scroll()?.nativeElement;
      if (element) element.scrollTop = 6 * HOUR_HEIGHT;
    });
  }
  isSunday(date: string): boolean {
    return new Date(date + 'T12:00:00Z').getUTCDay() === 0;
  }
  weekday(date: string): string {
    return ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(date + 'T12:00:00Z').getUTCDay()];
  }
}
