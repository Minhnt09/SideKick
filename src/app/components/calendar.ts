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
import { HOUR_HEIGHT, DAY_HEIGHT, taskGeometry } from '../../core/calendar-view';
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
  readonly toggle = output<Task>();
  readonly scroll = viewChild<ElementRef<HTMLElement>>('scroll');
  readonly hours = Array.from({ length: 25 }, (_, index) => index);
  readonly dayHeight = DAY_HEIGHT;
  readonly hourHeight = HOUR_HEIGHT;
  readonly time = formatTime;
  readonly date = formatDate;
  readonly placed = computed(() =>
    this.state.days().map((day) => ({
      day,
      tasks: this.tasks()
        .filter((task) => task.date === day && task.start !== undefined && task.end !== undefined)
        .map((task) => ({ ...task, ...taskGeometry(task.start ?? 0, task.end ?? 0) }))
        .sort((a, b) => (a.start ?? 0) - (b.start ?? 0) || a.id.localeCompare(b.id)),
    })),
  );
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
