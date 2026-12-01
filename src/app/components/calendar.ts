import { PointerDrag, type PointerGesture } from './pointer-drag';
import { moveRange, resizeRange, minutesToPixels } from '../../core/calendar/drag';
import { layoutTasks } from '../../core/calendar/layout';
import { weekProgress } from '../../core/calendar/progress';
import {
  Component,
  DestroyRef,
  signal,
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
  private session?: { task: Task; event: PointerGesture; scrollTop: number };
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
        scrollTop: this.scroll()?.nativeElement.scrollTop ?? 0,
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
    const delta = event.y - event.startY + scroll.scrollTop - session.scrollTop;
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
      valid:
        !!lane &&
        event.y >= Math.max(0, viewport.top) &&
        event.y < Math.min(window.innerHeight, viewport.bottom),
    });
  }
  private visibleBounds(
    scroll: HTMLElement,
    clipToGrid = true,
  ): {
    top: number;
    bottom: number;
    left: number;
    right: number;
  } {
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
      left: rect.left,
      right: rect.right,
      top: Math.max(0, rect.top),
      bottom: Math.min(
        window.innerHeight,
        clipToGrid ? rect.bottom : window.innerHeight,
        ...overlays.map((box) => box.top),
      ),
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
        event.y < Math.max(0, rect.top) ||
        event.y >= Math.min(window.innerHeight, rect.bottom)
      )
        return;
      const direction =
        event.y < Math.max(0, rect.top) + 24
          ? -1
          : event.y > Math.min(window.innerHeight, rect.bottom) - 24
            ? 1
            : 0;
      if (direction) {
        scroll.scrollTop += direction * 6;
        this.preview();
        this.frame = requestAnimationFrame(tick);
      }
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
  readonly empty = computed(() =>
    this.state.wide()
      ? this.progress().total === 0
      : !this.tasks().some((task) => task.date === this.state.selectedDate()),
  );
  readonly toggle = output<Task>();
  readonly scroll = viewChild<ElementRef<HTMLElement>>('scroll');
  readonly hours = Array.from({ length: 25 - this.startHour }, (_, index) => index + this.startHour);
  readonly dayHeight = DAY_HEIGHT - this.startHour * HOUR_HEIGHT;
  readonly hourHeight = HOUR_HEIGHT;
  readonly time = formatTime;
  readonly date = formatDate;
  readonly placed = computed(() =>
    this.state.days().map((day) => {
      const rows = layoutTasks(
        this.tasks().filter((task) => task.date === day && (task.end ?? 0) > this.startMinute),
        this.state.wide() ? 3 : 2,
      );
      return {
        day,
        tasks: rows.filter((row) => !row.hidden).map((row) => ({
          ...row.task, ...row,
          top: Math.max(0, this.timeTop(row.task.start ?? this.startMinute)),
          height: Math.max(20, minutesToPixels((row.task.end ?? this.startMinute) - Math.max(this.startMinute, row.task.start ?? this.startMinute))),
        })),
        groups: rows
          .filter((row) => row.groupFirst && row.hiddenCount > 0)
          .map((row) => ({
            id: row.groupId,
            top: Math.max(0, this.timeTop(row.task.start ?? this.startMinute) - 44),
            hidden: row.hiddenCount,
          })),
      };
    }),
  );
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
      start: Math.min(1439, Math.max(this.startMinute,
        this.startMinute + Math.floor(((event.clientY - lane.getBoundingClientRect().top) / HOUR_HEIGHT) * 60))),
    };
  }
  hover(event: PointerEvent, day: string): void {
    this.hoverSlot.set(event.pointerType === 'touch' || this.session ? undefined : this.slotAt(event, day));
  }
  blank(event: MouseEvent, day: string): void {
    const slot = this.slotAt(event, day);
    if (slot) {
      this.hoverSlot.set(undefined);
      this.create.emit(slot);
    }
  }
  private fitCleanup?: () => void;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.stopDrag();
      this.fitCleanup?.();
    });
    afterNextRender(() => {
      const element = this.scroll()?.nativeElement;
      if (!element) return;
      const observed = new Set<HTMLElement>();
      const resize =
        typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => fit());
      const fit = () => {
        const bounds = this.visibleBounds(element, false);
        const height = Math.min(
          window.innerWidth <= 660 ? 432 : 480,
          Math.max(96, bounds.bottom - bounds.top),
        );
        const value = height + 'px';
        if (element.style.maxHeight !== value) element.style.maxHeight = value;
        const nodes = new Set(
          document.querySelectorAll<HTMLElement>('.quick-panel,.notice,.mobile-tabs,.quick-toggle'),
        );
        for (const node of observed)
          if (!nodes.has(node)) {
            resize?.unobserve(node);
            observed.delete(node);
          }
        for (const node of nodes)
          if (!observed.has(node)) {
            resize?.observe(node);
            observed.add(node);
          }
      };
      const mutation = new MutationObserver(() => fit());
      mutation.observe(document.querySelector('.shell') ?? document.body, {
        childList: true,
        subtree: true,
      });
      window.addEventListener('resize', fit);
      window.addEventListener('scroll', fit);
      fit();
      element.scrollTop = 0;
      this.fitCleanup = () => {
        mutation.disconnect();
        resize?.disconnect();
        window.removeEventListener('resize', fit);
        window.removeEventListener('scroll', fit);
      };
    });
  }
  isSunday(date: string): boolean {
    return new Date(date + 'T12:00:00Z').getUTCDay() === 0;
  }
  weekday(date: string): string {
    return ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(date + 'T12:00:00Z').getUTCDay()];
  }
}
