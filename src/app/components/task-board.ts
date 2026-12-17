import { Component, computed, inject, signal } from '@angular/core';
import { Workspace } from '../workspace';
import type { Task } from '../../core/db/schemas';
import { wireDescription } from '../../core/db/task-fields';
import { shiftDate } from '../../core/lib/date';

type Column =
  'title' | 'job' | 'priority' | 'stage' | 'progress' | 'due' | 'description' | 'focusDay';
type Option = 'job' | 'priority' | 'stage';
@Component({ selector: 'app-task-board', templateUrl: './task-board.html' })
export class TaskBoard {
  readonly state = inject(Workspace);
  readonly date = this.state.selectedDate;
  readonly labels = {
    job: ['Job chính', 'Job phụ', 'Cá nhân'],
    priority: ['Cao', 'Vừa', 'Thấp'],
    stage: ['Cần làm', 'Đang làm', 'Đang chờ'],
  };
  readonly choices: Option[] = ['job', 'priority', 'stage'];
  readonly names = { job: 'Phân loại', priority: 'Ưu tiên', stage: 'Trạng thái' };
  readonly defaults = { job: 0, priority: 1, stage: 0 };
  readonly columns: [Column, string][] = [
    ['title', 'Công việc'],
    ['job', 'Phân loại'],
    ['priority', 'Ưu tiên'],
    ['stage', 'Trạng thái'],
    ['progress', 'Tiến độ'],
    ['due', 'Hạn'],
    ['description', 'Ghi chú'],
    ['focusDay', '★'],
  ];
  readonly view = signal(0);
  readonly query = signal('');
  readonly filters = signal({ job: -1, priority: -1, stage: -1 });
  readonly sort = signal<{ key: Column; dir: number } | null>(null);
  readonly tasks = computed(() => this.state.service.data().tasks.filter((t) => !t.date));
  readonly lists = computed(() => {
    const active = this.tasks().filter((t) => t.status !== 'done');
    return [
      active,
      active.filter((t) => this.picked(t)),
      this.tasks().filter((t) => t.status === 'done'),
    ];
  });
  readonly tabs = computed(() => [
    'Tất cả',
    this.date() === this.state.calendar.today()
      ? 'Hôm nay'
      : this.state.formattedDate(this.date()).slice(0, 5),
    'Đã xong',
  ]);
  readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase(),
      f = this.filters(),
      sort = this.sort();
    const result = this.lists()[this.view()].filter(
      (t) =>
        this.choices.every(
          (k) => f[k] < 0 || (k === 'stage' && t.status === 'done') || this.option(t, k) === f[k],
        ) && [t.title, t.description].join(' ').toLowerCase().includes(q),
    );
    if (sort) {
      const { key, dir } = sort;
      result.sort((a, b) => {
        if (key === 'progress') return dir * (this.percent(a) - this.percent(b));
        if (key === 'due' && (!a.due || !b.due)) return Number(!!b.due) - Number(!!a.due);
        if (key === 'focusDay') return dir * (Number(this.picked(b)) - Number(this.picked(a)));
        if (key === 'priority' || key === 'job' || key === 'stage')
          return dir * (this.option(a, key) - this.option(b, key));
        return dir * (a[key] ?? '').localeCompare(b[key] ?? '', 'vi');
      });
    }
    return result;
  });
  option(t: Task, k: Option) {
    return t[k] ?? this.defaults[k];
  }
  picked(t: Task) {
    return !!t.focusDay && t.focusDay <= this.date();
  }
  order(key: Column) {
    const s = this.sort();
    this.sort.set(s?.key !== key ? { key, dir: 1 } : s.dir === 1 ? { key, dir: -1 } : null);
  }
  filter(k: Option, v: string) {
    this.filters.update((f) => ({ ...f, [k]: +v }));
  }
  day(n: number) {
    this.state.calendar.select(n ? shiftDate(this.date(), n) : this.state.calendar.today());
    this.view.set(1);
  }
  openForm() {
    const f = this.filters();
    this.state.open(undefined, 'Chưa xếp lịch', () => {
      this.state.draft.set('board', {
        job: f.job < 0 ? undefined : f.job,
        priority: f.priority < 0 ? undefined : f.priority,
        stage: f.stage < 0 ? undefined : f.stage,
        focusDay: this.view() === 1 || f.stage === 1 ? this.date() : undefined,
      });
      if (this.view() === 2) this.view.set(0);
      this.query.set('');
    });
  }
  startQuick() {
    this.state.requireAccount(
      () => document.querySelector<HTMLInputElement>('[name="quickUnscheduled"]')?.focus(),
      { kind: 'unscheduled', screen: 'Chưa xếp lịch', date: this.date() },
    );
  }
  async add() {
    const w = this.state;
    if (
      !w.requireAccount(() => w.open(undefined, 'Chưa xếp lịch'), {
        kind: 'form',
        screen: 'Chưa xếp lịch',
        date: this.date(),
      })
    )
      return;
    const title = w.quickUnscheduled().trim();
    if (!title) return;
    const f = this.filters(),
      scope = w.service.scope();
    await w.perform(async () => {
      const entry = await w.service.operations.applyBatch([
        {
          table: 'tasks',
          patch: {
            title,
            status: 'todo',
            color: 'blue',
            createdBy: 'manual',
            job: f.job < 0 ? undefined : f.job,
            priority: f.priority < 0 ? undefined : f.priority,
            stage: f.stage < 0 ? undefined : f.stage,
            focusDay: this.view() === 1 || f.stage === 1 ? this.date() : undefined,
          },
        },
      ]);
      if (scope !== w.service.scope()) return;
      if (w.quickUnscheduled().trim() === title) w.quickUnscheduled.set('');
      this.query.set('');
      if (this.view() === 2) this.view.set(0);
      w.success('Đã thêm việc.', entry);
    });
  }
  async patch(t: Task, patch: Partial<Task>) {
    const w = this.state,
      scope = w.service.scope();
    if (w.busy()) {
      w.error.set('Đang lưu thay đổi trước. Vui lòng thử lại.');
      return false;
    }
    let ok = false;
    await w.perform(async () => {
      if ((wireDescription({ ...t, ...patch })?.length ?? 0) > 2000)
        throw new Error('Ghi chú quá dài. Hãy rút ngắn trước khi lưu.');
      const entry = await w.service.operations.applyBatch([
        { table: 'tasks', id: t.id, expectedRev: t.rev, patch },
      ]);
      if (w.service.scope() !== scope) return;
      ok = true;
      w.success('Đã lưu công việc.', entry);
    });
    return ok;
  }
  percent(t: Task) {
    return t.status === 'done' ? 100 : (t.progress ?? 0);
  }
  readonly drag = signal<{ pointer: number; task: Task; value: number } | null>(null);
  preview(t: Task) {
    const drag = this.drag();
    return drag?.task.id === t.id ? drag.value : this.percent(t);
  }
  private position(event: PointerEvent) {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return Math.max(0, Math.min(100, Math.round((100 * (event.clientX - rect.left)) / rect.width)));
  }
  startDrag(event: PointerEvent, t: Task) {
    if (
      !event.isPrimary ||
      event.button !== 0 ||
      this.drag() ||
      t.status === 'done' ||
      this.state.busy()
    )
      return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.drag.set({ pointer: event.pointerId, task: t, value: this.position(event) });
  }
  moveDrag(event: PointerEvent) {
    const drag = this.drag();
    if (drag?.pointer === event.pointerId) this.drag.set({ ...drag, value: this.position(event) });
  }
  cancelDrag(event: PointerEvent) {
    if (this.drag()?.pointer === event.pointerId) this.drag.set(null);
  }
  async endDrag(event: PointerEvent) {
    const drag = this.drag();
    if (drag?.pointer !== event.pointerId) return;
    const value = this.position(event);
    this.drag.set(null);
    await this.setPercent(drag.task, value);
  }
  async setPercent(t: Task, value: number, el?: HTMLInputElement) {
    if (!Number.isInteger(value) || value < 0 || value > 100) {
      if (el) el.value = String(this.percent(t));
      this.state.error.set('Tiến độ phải là số nguyên từ 0 đến 100.');
      return;
    }
    if (value === this.percent(t)) return;
    const patch: Partial<Task> = value === 100 ? { status: 'done' } : { progress: value };
    if (value > 0 && value < 100 && !t.stage) {
      patch.stage = 1;
      if (!this.picked(t)) patch.focusDay = this.date();
    }
    if (!(await this.patch(t, patch)) && el) el.value = String(this.percent(t));
  }
  async choose(t: Task, k: Option, el: HTMLSelectElement) {
    const patch: Partial<Task> = { [k]: +el.value };
    if (k === 'stage' && patch.stage === 1 && !this.picked(t)) patch.focusDay = this.date();
    if (!(await this.patch(t, patch))) el.value = String(this.option(t, k));
  }
  async text(
    t: Task,
    k: 'title' | 'description' | 'due',
    el: HTMLInputElement | HTMLTextAreaElement,
  ) {
    const value = k === 'title' ? el.value.replace(/[\r\n]+/g, ' ').trim() : el.value;
    if (k === 'title') el.value = value;
    if (!value && k === 'title') {
      el.value = t.title;
      return;
    }
    if (value === (t[k] ?? '')) return;
    if (!(await this.patch(t, { [k]: value || undefined }))) el.value = t[k] ?? '';
  }
  next(event: Event) {
    event.preventDefault();
    const el = event.target as HTMLElement;
    const row = el.closest('tr');
    const next =
      row?.nextElementSibling?.querySelector<HTMLElement>(
        '[data-field="' + el.dataset['field'] + '"]',
      ) ?? document.querySelector<HTMLElement>('app-task-board [name=quickUnscheduled]');
    next?.focus();
  }
}
