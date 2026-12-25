import { DRAG_DISTANCE, TOUCH_DRAG_DISTANCE, PointerDrag, type PointerGesture } from './pointer-drag';
import { moveRange, resizeRange, minutesToPixels } from '../../core/calendar/drag';
import { layoutTasks } from '../../core/calendar/layout';
import {
  Component,
  afterEveryRender,
  DestroyRef,
  linkedSignal,
  effect,
  signal,
  ElementRef,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { Workspace } from '../workspace';
import { ClockService } from '../services/clock.service';
import { CalendarState } from '../services/calendar-state.service';
import type { Task } from '../../core/db/schemas';
import { preference } from '../services/view-preferences';
import { HOUR_HEIGHT } from '../../core/calendar-view';
import { formatDate, shiftDate, weekStart, daysInMonth } from '../../core/lib/date';
import { formatTime, normalize } from '../../core/lib/time';

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [PointerDrag],
  host: {
    '(document:contextmenu)': 'context($event)',
    '(document:keydown)': 'keys($event)',
    '(window:blur)': 'abortSelection()',
    '(window:resize)': 'dismissMenu()',
  },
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
        copy?: boolean;
      }
    | undefined
  >(undefined);
  readonly dragMessage = signal('');
  private session?: { task: Task; event: PointerGesture; scrollY: number };
  private frame?: number;
  readonly prefs = preference('calendar');
  readonly sidebar = computed(() => this.prefs.get('sidebar') !== 'closed');
  readonly density = computed(() => this.prefs.get('density') ?? 'compact');
  readonly month = linkedSignal(() => this.state.selectedDate().slice(0, 7) + '-01');
  readonly weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  readonly dates = computed(() => {
    const month = this.month();
    const start = weekStart(month);
    const last = daysInMonth(Number(month.slice(0, 4)), Number(month.slice(5, 7)));
    const offset = (new Date(month + 'T12:00:00Z').getUTCDay() + 6) % 7;
    return Array.from({ length: Math.ceil((offset + last) / 7) * 7 }, (_, i) =>
      shiftDate(start, i),
    );
  });
  browseMonth(delta: number) {
    this.month.update((m) => shiftDate(m, delta < 0 ? -1 : 31).slice(0, 7) + '-01');
  }
  chooseDay(day: string) {
    this.state.select(day);
    this.month.set(day.slice(0, 7) + '-01');
  }
  readonly busyDays = computed(() => {
    const days = new Map<string, Task>();
    for (const task of this.tasks()) {
      if (task.date && (days.get(task.date)?.start ?? 1440) > (task.start ?? 0))
        days.set(task.date, task);
    }
    return days;
  });
  readonly coveredHour = computed(() => {
    if (!this.todayVisible() || this.now() < this.startMinute) return -1;
    const offset = this.now() % 60;
    return this.pixels(offset) < 21 ? Math.floor(this.now() / 60) : -1;
  });
  readonly backlog = computed(() => {
    const order = new Map((this.prefs.get('order') ?? '').split(',').map((id, i) => [id, i]));
    return this.tasks()
      .filter((t) => !t.date && t.status !== 'done')
      .sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity));
  });
  readonly reorder = signal<{ id: string; after: boolean } | undefined>(undefined);
  private moveJob(id: string, target: string, after: boolean) {
    const list = this.backlog().map((t) => t.id);
    if (id === target || !list.includes(id) || !list.includes(target)) return;
    list.splice(list.indexOf(id), 1);
    list.splice(list.indexOf(target) + Number(after), 0, id);
    this.prefs.set('order', list.join(','));
  }
  stepJob(event: Event, task: Task, direction: number) {
    event.preventDefault();
    const list = this.backlog();
    const target = list[list.indexOf(task) + direction];
    if (target) this.moveJob(task.id, target.id, direction > 0);
  }
  readonly previewCard = signal<{ task: Task; x: number; y: number; above: boolean } | undefined>(
    undefined,
  );
  private peekTimer?: number;
  hidePeek() {
    clearTimeout(this.peekTimer);
    this.previewCard.set(undefined);
  }
  peek(event: PointerEvent, task: Task) {
    this.hidePeek();
    if (event.pointerType !== 'mouse' || event.buttons || this.session || !this.state.wide())
      return;
    const node = event.currentTarget as HTMLElement;
    this.peekTimer = window.setTimeout(() => {
      if (!node.isConnected || !node.matches(':hover') || document.querySelector('dialog[open]'))
        return;
      const box = node.getBoundingClientRect();
      const above = box.bottom + 200 > window.innerHeight && box.top > 200;
      const y = above ? box.top - 6 : Math.min(window.innerHeight - 190, box.bottom + 6);
      this.previewCard.set({
        task,
        x: Math.max(8, Math.min(box.left, window.innerWidth - 288)),
        y,
        above,
      });
    }, 350);
  }
  swipe?: { x: number; y: number };
  swipeStart(event: TouchEvent) {
    const point = event.touches[0];
    if (this.suppressTouch && !this.menu().nativeElement.open) this.suppressTouch = false;
    this.swipe =
      !this.state.wide() &&
      event.touches.length === 1 &&
      !(event.target as Element).closest('[data-drag-mode],.overlap-label')
        ? { x: point.clientX, y: point.clientY }
        : undefined;
  }
  swipeEnd(event: TouchEvent) {
    const from = this.swipe,
      point = event.changedTouches[0];
    this.swipe = undefined;
    if (!from || !point || this.session || this.suppressTouch || this.state.wide()) return;
    const dx = point.clientX - from.x;
    if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(point.clientY - from.y)) return;
    this.suppressTouch = true;
    this.ignoreClick = true;
    if (event.cancelable) event.preventDefault();
    this.state.select(shiftDate(this.state.selectedDate(), dx < 0 ? 1 : -1));
  }
  today() {
    this.state.goToday();
    this.month.set(this.state.today().slice(0, 7) + '-01');
    this.centerTime();
  }
  private centerTime() {
    if (this.state.wide() || this.state.selectedDate() !== this.state.today()) return;
    requestAnimationFrame(() => {
      const grid = this.scroll()?.nativeElement.querySelector('.calendar-grid');
      if (!grid || this.state.wide() || document.querySelector('dialog[open]')) return;
      const marker =
        grid.getBoundingClientRect().top + this.timeTop(Math.max(this.startMinute, this.now()));
      window.scrollBy(0, marker - window.innerHeight * 0.45);
    });
  }
  private readonly available = signal(window.innerHeight - 320);
  readonly hourHeight = computed(() => {
    if (!this.state.wide() || this.density() === 'standard') return HOUR_HEIGHT;
    if (this.density() === 'large') return 64;
    return Math.max(24, Math.min(32, Math.floor((this.available() - this.shiftSpace()) / 18)));
  });
  readonly pixels = (minutes: number) =>
    (minutesToPixels(minutes) * this.hourHeight()) / HOUR_HEIGHT;
  readonly startHour = 6;
  readonly startMinute = this.startHour * 60;
  readonly timeTop = (minute: number) => this.pixels(minute - this.startMinute);
  gesture(event: PointerGesture, task: Task): void {
    if (event.phase === 'start') {
      if (task.date && (task.start === undefined || task.end === undefined)) return;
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
    if (!this.session.task.date) {
      const row = document
        .elementFromPoint(event.x, event.y)
        ?.closest<HTMLElement>('[data-backlog]');
      const id = row?.dataset['backlog'];
      if (row && id) {
        const bounds = row.getBoundingClientRect();
        const after = event.y > bounds.top + bounds.height / 2;
        this.dragging.set(undefined);
        this.reorder.set(id === task.id ? undefined : { id, after });
        if (event.phase === 'drop') {
          this.stopDrag();
          this.moveJob(task.id, id, after);
        }
        return;
      }
      this.reorder.set(undefined);
    }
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
      ) {
        if (event.copy && original.date)
          void this.workspace.copyAt(original, preview.date, preview.start, preview.end);
        else
          this.reschedule.emit({
            task: original,
            date: preview.date,
            start: preview.start,
            end: preview.end,
          });
      } else if (!preview?.valid) this.dragMessage.set('Đã hủy kéo. Việc giữ nguyên vị trí.');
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
    if (!target) {
      this.dragging.set(undefined);
      return;
    }
    if (!task.date) {
      const bounds = target.getBoundingClientRect();
      const minute =
        this.startMinute + Math.round(((event.y - bounds.top) * 4) / this.hourHeight()) * 15;
      const start = Math.max(this.startMinute, Math.min(1425, minute));
      this.dragging.set({
        id: task.id,
        title: task.title,
        color: task.color,
        date: target.dataset['date']!,
        start,
        end: Math.min(start + 60, 1440),
        left: target.offsetLeft,
        width: target.clientWidth,
        valid:
          !!lane &&
          event.y >= Math.max(viewport.top, bounds.top) &&
          event.y < Math.min(viewport.bottom, bounds.bottom),
      });
      return;
    }
    const delta =
      ((event.y - event.startY + window.scrollY - session.scrollY) * HOUR_HEIGHT) /
      this.hourHeight();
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
      copy: event.copy,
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
    this.reorder.set(undefined);
    this.session = undefined;
    this.dragging.set(undefined);
  }
  readonly create = output<{ date: string; start: number; end?: number }>();
  readonly scroll = viewChild<ElementRef<HTMLElement>>('scroll');
  readonly hours = Array.from(
    { length: 25 - this.startHour },
    (_, index) => index + this.startHour,
  );
  readonly dayHeight = computed(() => (24 - this.startHour) * this.hourHeight());
  readonly time = formatTime;
  readonly date = formatDate;
  private readonly laneWidth = signal(0);
  readonly todayVisible = computed(() => this.placed().some((l) => l.day === this.state.today()));
  readonly condensed = signal(false);
  readonly expanded = signal(false);
  readonly isShift = (task: Task) =>
    (task.end ?? 0) - (task.start ?? 0) >= 240 &&
    /^di\s+lam(?:\s+co\s+dinh)?$/.test(normalize(task.title.trim()));
  readonly shiftCounts = computed(() => {
    const days = this.state.wide() ? this.state.days() : [this.state.selectedDate()];
    const counts = new Map(days.map((day) => [day, 0]));
    for (const t of this.tasks()) {
      if (t.date && counts.has(t.date) && (t.end ?? 0) > this.startMinute && this.isShift(t))
        counts.set(t.date, counts.get(t.date)! + 1);
    }
    return Math.max(0, ...counts.values());
  });
  readonly hasShift = computed(() => this.shiftCounts() > 0);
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
  readonly shiftHeight = 60;
  readonly shiftSpace = computed(() =>
    this.expanded() ? 0 : this.shiftCounts() * this.shiftHeight,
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
                this.pixels(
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
  readonly workspace = inject(Workspace);
  readonly menu = viewChild.required<ElementRef<HTMLDialogElement>>('menu');
  readonly selected = signal<Task | undefined>(undefined);
  readonly showColors = signal(false);
  private hold?: { id: number; timer: number; x: number; y: number };
  private suppressTouch = false;
  private cancelTap = false;

  private taskAt(target: EventTarget | null) {
    if (!(target instanceof Element)) return;
    const id = target.closest<HTMLElement>('.calendar-task[data-task-id]')?.dataset['taskId'];
    return id ? this.tasks().find((t) => t.id === id) : undefined;
  }
  context(event: MouseEvent) {
    const task = this.taskAt(event.target);
    if (!task) return;
    event.preventDefault();
    if (this.hold) this.suppressTouch = true;
    this.stopHold();
    if (!this.menu().nativeElement.open) this.openMenu(event.clientX, event.clientY, task);
  }
  menuPointerDown = false;
  menuClick(event: MouseEvent) {
    // Lifting the finger after a long press can send a click to the new backdrop.
    if (this.menuPointerDown && event.target === this.menu().nativeElement) this.dismissMenu();
  }
  openMenu(x: number, y: number, task: Task) {
    this.menuPointerDown = false;
    this.selected.set(task);
    this.showColors.set(false);
    const panel = this.menu().nativeElement;
    panel.style.left = Math.max(8, Math.min(x, innerWidth - 280)) + 'px';
    panel.style.top = Math.max(8, Math.min(y, innerHeight - 412)) + 'px';
    panel.showModal();
    requestAnimationFrame(() => {
      if (!panel.open) return;
      panel.querySelector('button')?.focus({ preventScroll: true });
    });
  }
  dismissMenu() {
    this.menu().nativeElement.close();
    this.selected.set(undefined);
  }
  menuAction(action: 'edit' | 'duplicate' | 'tomorrow' | 'time' | 'delete', task: Task) {
    this.dismissMenu();
    switch (action) {
      case 'edit':
        this.edit.emit(task);
        break;
      case 'duplicate':
        this.workspace.duplicate(task);
        break;
      case 'tomorrow':
        void this.workspace.moveTomorrow(task);
        break;
      case 'time':
        this.adjust.emit(task);
        this.workspace.focusTime = true;
        break;
      case 'delete':
        void this.workspace.remove(task);
        break;
    }
  }
  keys(event: KeyboardEvent) {
    this.hidePeek();
    if (event.key === 'Escape') this.abortSelection();
    if (
      event.key === '/' &&
      !event.repeat &&
      !event.isComposing &&
      !event.defaultPrevented &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.shiftKey &&
      event.target instanceof HTMLElement &&
      !event.target.closest('input,textarea,select,[contenteditable]') &&
      !document.querySelector('dialog[open],[role="dialog"],.settings-open') &&
      !this.workspace.guest()
    ) {
      event.preventDefault();
      if (this.state.wide()) this.prefs.set('sidebar', 'open');
      else this.workspace.quickRequested.set(true);
      const input = document.querySelector<HTMLInputElement>('#quick-command');
      this.focusQuick = !input?.getClientRects().length;
      if (!this.focusQuick) input?.focus();
      return;
    }
    if (
      event.isComposing ||
      event.altKey ||
      event.shiftKey ||
      event.defaultPrevented ||
      !(event.ctrlKey || event.metaKey) ||
      !(event.target instanceof HTMLElement) ||
      event.target.closest('input,textarea,select,[contenteditable]') ||
      document.querySelector('dialog[open]:not(.task-menu),[role="dialog"]')
    )
      return;
    const key = event.key.toLowerCase();
    if (key === 'd') {
      const task = this.selected() ?? this.taskAt(event.target);
      if (!task) return;
      event.preventDefault();
      if (!event.repeat) this.menuAction('duplicate', task);
    } else if (
      key === 'z' &&
      this.workspace.undoAvailable() &&
      !this.workspace.editing() &&
      this.workspace.undoEntry()?.images.every((i) => i.table === 'tasks')
    ) {
      event.preventDefault();
      this.dismissMenu();
      if (!event.repeat) void this.workspace.undo();
    }
  }
  startHold(event: PointerEvent, task: Task) {
    this.suppressTouch = false;
    this.cancelTap = false;
    if (event.pointerType !== 'touch' || !(event.target as Element).closest('.task-open')) return;
    this.stopHold();
    const x = event.clientX,
      y = event.clientY;
    this.hold = {
      id: event.pointerId,
      x,
      y,
      timer: window.setTimeout(() => {
        this.hold = undefined;
        this.suppressTouch = true;
        this.openMenu(x, y, task);
      }, 520),
    };
  }
  stopHold() {
    clearTimeout(this.hold?.timer);
    this.hold = undefined;
  }
  openTask(event: MouseEvent, task: Task) {
    if ((!this.suppressTouch && !this.cancelTap) || !event.detail) this.edit.emit(task);
    this.suppressTouch = false;
  }
  readonly range = signal<{ date: string; start: number; end: number } | undefined>(undefined);
  private anchor?: { id: number; start: number; y: number; date: string };
  private ignoreClick = false;
  private clickSlot?: { date: string; start: number };
  beginRange(event: PointerEvent, day: string) {
    this.ignoreClick = false;
    this.clickSlot = undefined;
    if (event.button !== 0 || event.pointerType !== 'mouse') return;
    const slot = this.slotAt(event, day);
    if (!slot) return;
    this.anchor = { ...slot, id: event.pointerId, y: event.clientY };
    (event.target as HTMLElement).setPointerCapture(event.pointerId);
  }
  abortSelection() {
    this.stopHold();
    if (this.anchor) this.ignoreClick = true;
    this.anchor = undefined;
    this.range.set(undefined);
  }
  finishRange(event: PointerEvent) {
    if (this.hold?.id === event.pointerId) this.stopHold();
    if (this.anchor?.id !== event.pointerId) return;
    const range = this.range();
    // A slightly shaky click still selects the time under the initial press.
    this.clickSlot = range ? undefined : { date: this.anchor.date, start: this.anchor.start };
    this.anchor = undefined;
    this.range.set(undefined);
    if (range) {
      this.ignoreClick = true;
      this.create.emit(range);
    }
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
            Math.round(
              ((event.clientY - lane.getBoundingClientRect().top) / this.hourHeight()) * 12,
            ) *
              5,
        ),
      ),
    };
  }
  hover(event: PointerEvent, day: string): void {
    if (
      this.hold?.id === event.pointerId &&
      Math.hypot(event.clientX - this.hold.x, event.clientY - this.hold.y) >= TOUCH_DRAG_DISTANCE
    ) {
      this.stopHold();
      this.cancelTap = true;
    }
    const anchor = this.anchor;
    if (anchor?.id === event.pointerId && Math.abs(event.clientY - anchor.y) < DRAG_DISTANCE)
      this.range.set(undefined);
    if (anchor?.id === event.pointerId && Math.abs(event.clientY - anchor.y) >= DRAG_DISTANCE) {
      const lane = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const minute = Math.min(
        1440,
        Math.max(
          this.startMinute,
          this.startMinute + Math.round(((event.clientY - lane.top) * 12) / this.hourHeight()) * 5,
        ),
      );
      const start = Math.min(anchor.start, minute);
      this.range.set({ date: anchor.date, start, end: Math.max(start + 5, minute, anchor.start) });
      this.hoverSlot.set(undefined);
      return;
    }
    this.hoverSlot.set(
      event.pointerType === 'touch' || this.session ? undefined : this.slotAt(event, day),
    );
  }
  blank(event: MouseEvent, day: string): void {
    if (this.ignoreClick && event.detail) return;
    const slot = event.detail && this.clickSlot?.date === day ? this.clickSlot : this.slotAt(event, day);
    this.clickSlot = undefined;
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
  private focusQuick = false;
  constructor() {
    afterEveryRender(() => {
      if (!this.focusQuick) return;
      const input = document.querySelector<HTMLInputElement>('#quick-command');
      if (!input?.getClientRects().length) return;
      this.focusQuick = false;
      input.focus();
    });
    effect((onCleanup) => {
      const scroll = this.scroll()?.nativeElement;
      if (!scroll) return;
      this.state.wide();
      const measure = () => {
        const top = scroll.getBoundingClientRect().top + window.scrollY;
        this.available.set(window.innerHeight - top - 40);
        this.laneWidth.set(
          scroll.querySelector('.calendar-lane')?.getBoundingClientRect().width ?? 0,
        );
      };
      if (typeof ResizeObserver === 'undefined') {
        measure();
        window.addEventListener('resize', measure);
        onCleanup(() => window.removeEventListener('resize', measure));
        return;
      }
      const observer = new ResizeObserver(measure);
      observer.observe(scroll);
      observer.observe(scroll.closest('.calendar')!);
      window.addEventListener('resize', measure);
      onCleanup(() => {
        observer.disconnect();
        window.removeEventListener('resize', measure);
      });
    });
    const onScroll = () => {
      this.hidePeek();
      this.condensed.set(window.scrollY > 200);
    };
    if (window.scrollY === 0) this.centerTime();
    effect(() => {
      this.workspace.service.scope();
      this.hidePeek();
    });
    inject(DestroyRef).onDestroy(() => this.hidePeek());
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
