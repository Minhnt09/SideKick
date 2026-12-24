import { PointerDrag, type PointerGesture } from './pointer-drag';
import { moveRange, resizeRange, minutesToPixels } from '../../core/calendar/drag';
import { layoutTasks } from '../../core/calendar/layout';
import { weekProgress } from '../../core/calendar/progress';
import {
  Component,
  DestroyRef,
  effect,
  signal,
  ElementRef,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { ClockService } from '../services/clock.service';
import { CalendarState } from '../services/calendar-state.service';
import type { Task } from '../../core/db/schemas';
import { HOUR_HEIGHT, DAY_HEIGHT } from '../../core/calendar-view';
import { formatDate } from '../../core/lib/date';
import { formatTime, normalize } from '../../core/lib/time';

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [PointerDrag],
  templateUrl: './calendar.html',
})
export class Calendar {
  readonly state = inject(CalendarState);
  readonly tasks = input<Task[]>([]);
  readonly edit = output<Task>();
  readonly adjust = output<Task>();
  readonly reschedule = output<{ task: Task; date: string; start: number; end: number }>();
  readonly dragging = signal<
    | {
        id: string;
        title: string;
        color: string;
        date: string;
        start: number;
        end: number;
        left: number;
        width: number;
        valid: boolean;
      }
    | undefined
  >(undefined);
  readonly dragMessage = signal('');
  private session?: { task: Task; event: PointerGesture; scrollY: number };
  private frame?: number;
  readonly pixels = minutesToPixels;
  readonly startHour = 6;
  readonly startMinute = this.startHour * 60;
  readonly timeTop = (minute: number) => minutesToPixels(minute - this.startMinute);
  gesture(event: PointerGesture, task: Task): void {
    if (event.phase === 'start') {
      if (task.start === undefined || task.end === undefined || !task.date) return;
      this.session = {
        task: { ...task },
        event,
        scrollY: window.scrollY,
      };
      this.dragMessage.set('');
      this.hoverSlot.set(undefined);
    }
    if (!this.session) return;
    if (event.phase === 'cancel') {
      this.stopDrag();
      return;
    }
    this.session.event = event;
    this.preview();
    if (event.phase === 'move') this.autoScroll();
    if (event.phase === 'drop') {
      const preview = this.dragging(),
        original = this.session.task;
      this.stopDrag();
      if (
        preview?.valid &&
        (preview.date !== original.date ||
          preview.start !== original.start ||
          preview.end !== original.end)
      )
        this.reschedule.emit({
          task: original,
          date: preview.date,
          start: preview.start,
          end: preview.end,
        });
      else if (!preview?.valid) this.dragMessage.set('Đã hủy kéo. Việc giữ nguyên vị trí.');
    }
  }
  private preview(): void {
    const session = this.session,
      scroll = this.scroll()?.nativeElement;
    if (!session || !scroll) return;
    const { event, task } = session;
    const viewport = this.visibleBounds(scroll);
    const lanes = Array.from(scroll.querySelectorAll<HTMLElement>('.calendar-lane'));
    const lane = lanes.find((node) => {
      const rect = node.getBoundingClientRect();
      return rect.width > 0 && event.x >= rect.left && event.x < rect.right;
    });
    const origin = lanes.find((node) => node.dataset['date'] === task.date);
    const target = lane ?? origin;
    if (!target) return;
    const delta = event.y - event.startY + window.scrollY - session.scrollY;
    const range =
      event.mode === 'resize'
        ? resizeRange(task.start ?? 0, task.end ?? 1, delta)
        : moveRange(task.start ?? 0, task.end ?? 1, delta);
    const earliest = Math.min(this.startMinute, task.start ?? this.startMinute);
    if (event.mode !== 'resize' && range.start < earliest) {
      range.end += earliest - range.start;
      range.start = earliest;
    }
    this.dragging.set({
      id: task.id,
      title: task.title,
      color: task.color,
      date:
        event.mode === 'resize' || !this.state.wide()
          ? (task.date ?? '')
          : (target.dataset['date'] ?? ''),
      ...range,
      left: (event.mode === 'resize' ? origin : target)?.offsetLeft ?? 0,
      width: (event.mode === 'resize' ? origin : target)?.clientWidth ?? 0,
      valid: !!lane && event.y >= viewport.top && event.y < viewport.bottom,
    });
  }
  private visibleBounds(scroll: HTMLElement) {
    const rect = scroll.getBoundingClientRect();
    const overlays = Array.from(
      document.querySelectorAll<HTMLElement>('.quick-panel,.notice,.mobile-tabs,.quick-toggle'),
    )
      .map((node) => node.getBoundingClientRect())
      .filter(
        (box) =>
          box.height > 0 &&
          box.left < rect.right &&
          box.right > rect.left &&
          box.top > Math.max(0, rect.top),
      );
    return {
      grid: rect,
      left: rect.left,
      right: rect.right,
      top: Math.max(0, rect.top),
      bottom: Math.min(window.innerHeight, rect.bottom, ...overlays.map((box) => box.top)),
    };
  }
  private autoScroll(): void {
    if (this.frame !== undefined) return;
    const tick = () => {
      this.frame = undefined;
      const session = this.session,
        scroll = this.scroll()?.nativeElement;
      if (!session || !scroll) return;
      const rect = this.visibleBounds(scroll),
        event = session.event;
      if (
        event.x < rect.left ||
        event.x >= rect.right ||
        event.y < rect.top ||
        event.y >= rect.bottom
      )
        return;

      // Only reveal hidden rows. Scrolling past the grid would move a valid
      // drop target away from a stationary pointer between preview and release.
      const edge = 24;
      const step = 6;
      let delta = 0;
      if (event.y < rect.top + edge && event.y < event.startY) {
        delta = -Math.min(step, Math.floor(rect.top - rect.grid.top));
      } else if (event.y > rect.bottom - edge && event.y > event.startY) {
        delta = Math.min(step, Math.floor(rect.grid.bottom - rect.bottom));
      }
      if (!delta) return;
      const before = window.scrollY;
      window.scrollBy(0, delta);
      if (window.scrollY === before) return;
      this.preview();
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }
  private stopDrag(): void {
    if (this.frame !== undefined) cancelAnimationFrame(this.frame);
    this.frame = undefined;
    this.session = undefined;
    this.dragging.set(undefined);
  }
  readonly create = output<{ date: string; start: number }>();
  readonly showDay = output<string>();
  readonly progress = computed(() => weekProgress(this.tasks(), this.state.week()));
  readonly toggle = output<Task>();
  readonly scroll = viewChild<ElementRef<HTMLElement>>('scroll');
  readonly hours = Array.from(
    { length: 25 - this.startHour },
    (_, index) => index + this.startHour,
  );
  readonly dayHeight = DAY_HEIGHT - this.startHour * HOUR_HEIGHT;
  readonly hourHeight = HOUR_HEIGHT;
  readonly time = formatTime;
  readonly date = formatDate;
  private readonly laneWidth = signal(0);
  readonly todayVisible = computed(() => this.placed().some((l) => l.day === this.state.today()));
  readonly condensed = signal(false);
  readonly expanded = signal(false);
  readonly isShift = (task: Task) =>
    (task.end ?? 0) - (task.start ?? 0) >= 240 &&
    /^di\s+lam(?:\s+co\s+dinh)?$/.test(normalize(task.title.trim()));
  readonly hasShift = computed(() =>
    this.tasks().some(
      (t) =>
        t.date &&
        (t.end ?? 0) > this.startMinute &&
        (this.state.wide()
          ? this.state.days().includes(t.date)
          : t.date === this.state.selectedDate()) &&
        this.isShift(t),
    ),
  );
  readonly saving = input(false);
  readonly failure = input('');
  readonly overlap = signal('');
  showGroup(event: MouseEvent, id: string, panel: HTMLDialogElement) {
    this.overlap.set(id);
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    panel.style.setProperty('--anchor-x', box.left + 'px');
    panel.style.setProperty('--anchor-y', box.top + 'px');
    panel.showModal();
  }
  readonly overlapping = computed(
    () =>
      this.placed()
        .flatMap((l) => l.groups)
        .find((g) => g.id === this.overlap())?.items ?? [],
  );
  readonly focusTasks = computed(() => {
    const today = this.state.today();
    return this.tasks()
      .filter(
        (t) =>
          t.status !== 'done' &&
          (t.date === today || (!t.date && t.focusDay && t.focusDay <= today)),
      )
      .sort((a, b) => (a.start ?? 1440) - (b.start ?? 1440));
  });
  readonly chosen = signal('');
  readonly current = computed(() => {
    const list = this.focusTasks(),
      now = this.now();
    const active = list.filter((t) => (t.start ?? 1440) <= now && (t.end ?? 0) > now);
    return (
      list.find((t) => t.id === this.chosen()) ??
      active.find((t) => !this.isShift(t)) ??
      active[0] ??
      list.find((t) => !t.date) ??
      list[0]
    );
  });
  readonly next = computed(() =>
    this.focusTasks().find((t) => t !== this.current() && (t.start ?? -1) > this.now()),
  );
  readonly shiftHeight = 60;
  readonly shiftSpace = computed(
    () => Math.max(0, ...this.placed().map((lane) => lane.shifts.length)) * this.shiftHeight,
  );
  readonly placed = computed(() => {
    const days = this.state.wide() ? this.state.days() : [this.state.selectedDate()];
    const byDay = new Map(days.map((day) => [day, [] as Task[]]));
    for (const task of this.tasks()) {
      if (task.date && (task.end ?? 0) > this.startMinute) byDay.get(task.date)?.push(task);
    }
    return days.map((day) => {
      const limit = Math.max(
        1,
        Math.min(this.state.wide() ? 3 : 2, Math.floor(this.laneWidth() / 90)),
      );
      // Work shifts keep their real times, but never consume a timed overlap column.
      const shifts: Task[] = [],
        timed: Task[] = [];
      for (const task of byDay.get(day) ?? []) {
        const shift = !this.expanded() && this.isShift(task);
        (shift ? shifts : timed).push(task);
      }
      shifts.sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
      const rows = layoutTasks(timed, limit);
      return {
        day,
        shifts,
        tasks: [
          ...shifts.map((task, index) => ({
            ...task,
            original: task,
            column: 0,
            columns: 1,
            top: (index - shifts.length) * this.shiftHeight,
            height: this.shiftHeight - 4,
          })),
          ...rows
            .filter((row) => !row.hidden)
            .map((row) => ({
              ...row.task,
              original: row.task,
              column: row.column,
              columns: row.columns,
              top: Math.max(0, this.timeTop(row.task.start ?? this.startMinute)),
              height: Math.max(
                20,
                minutesToPixels(
                  (row.task.end ?? this.startMinute) -
                    Math.max(this.startMinute, row.task.start ?? this.startMinute),
                ),
              ),
            })),
        ],
        groups: rows
          .filter((row) => row.groupFirst && row.hiddenCount > 0)
          .map((row) => ({
            id: row.groupId,
            items: rows.filter((r) => r.groupId === row.groupId).map((r) => r.task),
            top: Math.max(0, this.timeTop(row.task.start ?? this.startMinute) - 44),
            hidden: row.hiddenCount,
          })),
      };
    });
  });
  selectDay(day: string): void {
    this.state.select(day);
    this.showDay.emit(day);
  }
  readonly hoverSlot = signal<{ date: string; start: number } | undefined>(undefined);
  private slotAt(event: MouseEvent, day: string): { date: string; start: number } | undefined {
    const target = event.target as HTMLElement;
    if (target.closest('.calendar-task,.overlap-label')) return;
    const lane = target.closest<HTMLElement>('.calendar-lane');
    if (!lane) return;
    return {
      date: day,
      start: Math.min(
        1435,
        Math.max(
          this.startMinute,
          this.startMinute +
            Math.floor(((event.clientY - lane.getBoundingClientRect().top) / HOUR_HEIGHT) * 12) * 5,
        ),
      ),
    };
  }
  hover(event: PointerEvent, day: string): void {
    this.hoverSlot.set(
      event.pointerType === 'touch' || this.session ? undefined : this.slotAt(event, day),
    );
  }
  blank(event: MouseEvent, day: string): void {
    const slot = this.slotAt(event, day);
    if (slot) {
      this.hoverSlot.set(undefined);
      this.create.emit(slot);
    }
  }
  private readonly clock = inject(ClockService).now;
  private minute() {
    const now = this.clock();
    return now.getHours() * 60 + now.getMinutes();
  }
  readonly now = signal(this.minute());
  constructor() {
    effect((onCleanup) => {
      const scroll = this.scroll()?.nativeElement;
      if (!scroll) return;
      this.state.wide();
      const measure = () =>
        this.laneWidth.set(
          scroll.querySelector('.calendar-lane')?.getBoundingClientRect().width ?? 0,
        );
      if (typeof ResizeObserver === 'undefined') {
        measure();
        window.addEventListener('resize', measure);
        onCleanup(() => window.removeEventListener('resize', measure));
        return;
      }
      const observer = new ResizeObserver(measure);
      observer.observe(scroll);
      onCleanup(() => observer.disconnect());
    });
    const onScroll = () => this.condensed.set(window.scrollY > 200);
    window.addEventListener('scroll', onScroll, { passive: true });
    inject(DestroyRef).onDestroy(() => window.removeEventListener('scroll', onScroll));
    const refresh = () => this.now.set(this.minute());
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    inject(DestroyRef).onDestroy(() => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      this.stopDrag();
    });
  }
  isSunday(date: string): boolean {
    return new Date(date + 'T12:00:00Z').getUTCDay() === 0;
  }
  weekday(date: string): string {
    return ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(date + 'T12:00:00Z').getUTCDay()];
  }
}
