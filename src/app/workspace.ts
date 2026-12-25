import { preference } from './services/view-preferences';
import { FinancePreferences } from './services/finance-preferences';
import { CalendarState } from './services/calendar-state.service';
import { DraftService, type Draft } from './services/draft.service';
import { Injectable, computed, inject, signal, DestroyRef, effect, untracked } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { $ZodError } from 'zod/v4/core';
import { DataService } from './services/data.service';
import {
  type RecordValue,
  type TableName,
  type Task,
  type Expense,
  type Note,
  colors,
  categories,
} from '../core/db/schemas';
import { type UndoEntry } from '../core/operations/operations';
import { type Backup } from '../core/backup/backup';
import { formatTime, parseTime, today } from '../core/lib/time';
import { shiftDate, formatDate } from '../core/lib/date';
import { expenseSummary } from '../core/lib/expense-summary';
import { searchNotes } from '../core/db/queries';

const dong = new Intl.NumberFormat('vi-VN');

type AccountIntent = {
  kind: 'browse' | 'form' | 'slot' | 'quick' | 'unscheduled' | 'import';
  screen: Screen;
  date: string;
  start?: number;
  end?: number;
};
export type Screen = 'Việc có lịch' | 'Chưa xếp lịch' | 'Chi tiêu' | 'Note' | 'Sao lưu';
@Injectable({ providedIn: 'root' })
export class Workspace {
  readonly service = inject(DataService);
  readonly finance = new FinancePreferences(this.service.scope);
  readonly guest = computed(
    () => this.service.scope() === 'signed-out',
  );
  readonly bankRequest = signal<'inbox' | 'setup' | null>(null);
  readonly accountMode = signal<'login' | 'signup'>('login');
  readonly accountOpen = signal(false);
  private accountTrigger?: HTMLElement;
  private afterAccount?: () => void;
  private accountIntent?: AccountIntent;
  showAccount(mode: 'login' | 'signup' = 'login'): void {
    this.accountTrigger =
      document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    this.accountMode.set(mode);
    this.accountOpen.set(true);
  }
  closeAccount(): void {
    this.accountOpen.set(false);
    this.afterAccount = undefined;
    this.accountIntent = undefined;
    sessionStorage.removeItem('sidekick-account-intent');
    (this.accountTrigger?.isConnected
      ? this.accountTrigger
      : document.querySelector<HTMLElement>('.account-menu-toggle')
    )?.focus({ preventScroll: true });
  }
  requireAccount(action: () => void, intent?: AccountIntent): boolean {
    if (!this.guest()) return true;
    this.afterAccount = action;
    this.accountIntent = intent;
    this.showAccount();
    return false;
  }
  rememberAccountIntent(): void {
    // Only navigation metadata, never form contents or account data.
    const intent = this.accountIntent ?? {
      kind: 'browse',
      screen: this.screen(),
      date: this.selectedDate(),
    };
    sessionStorage.setItem(
      'sidekick-account-intent',
      JSON.stringify({ ...intent, at: Date.now() }),
    );
  }
  private takeAccountIntent(): AccountIntent | undefined {
    const stored = sessionStorage.getItem('sidekick-account-intent');
    sessionStorage.removeItem('sidekick-account-intent');
    if (!stored) return;
    try {
      const intent = JSON.parse(stored);
      const age = Date.now() - intent.at;
      if (
        !Number.isFinite(age) ||
        age < 0 ||
        age > 600000 ||
        !this.screens.includes(intent.screen) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(intent.date)
      )
        return;
      return intent;
    } catch {
      return;
    }
  }
  private async restoreAccountIntent(
    intent: AccountIntent,
    continueAction: boolean,
  ): Promise<void> {
    const scope = this.service.scope();
    if (
      !(await this.router.navigateByUrl(this.paths[intent.screen])) ||
      this.service.scope() !== scope
    )
      return;
    this.selectedDate.set(intent.date);
    if (!continueAction) return;
    if (
      intent.kind === 'slot' &&
      Number.isInteger(intent.start) &&
      intent.start! >= 0 &&
      intent.start! < 1440
    )
      this.createAt({
        date: intent.date,
        start: intent.start!,
        end: Number.isInteger(intent.end) && intent.end! > intent.start! && intent.end! <= 1440
          ? intent.end : undefined,
      });
    else if (intent.kind === 'form') this.open(undefined, intent.screen);
    else if (intent.kind === 'import') this.notice.set('Đã đăng nhập. Chọn bản sao để nhập.');
    else if (intent.kind === 'quick') this.quickRequested.set(true);
    else if (intent.kind === 'unscheduled')
      document.querySelector<HTMLInputElement>('[name="quickUnscheduled"]')?.focus();
  }

  importStart(event: Event): void {
    if (
      !this.requireAccount(
        () => {
          this.notice.set('Đã đăng nhập. Chọn bản sao để nhập.');
          document.querySelector<HTMLInputElement>('input[type=file]')?.focus();
        },
        { kind: 'import', screen: 'Sao lưu', date: this.selectedDate() },
      )
    )
      event.preventDefault();
  }

  readonly screens: Screen[] = ['Việc có lịch', 'Chưa xếp lịch', 'Chi tiêu', 'Note', 'Sao lưu'];
  readonly screen = signal<Screen>('Việc có lịch');
  readonly quickUnscheduled = signal('');
  readonly formScreen = signal<Screen>('Việc có lịch');
  readonly inPlanner = computed(() =>
    this.screen() === 'Việc có lịch',
  );
  readonly calendar = inject(CalendarState);
  readonly selectedDate = this.calendar.selectedDate;
  readonly isSunday = computed(() => new Date(this.selectedDate() + 'T12:00:00').getDay() === 0);
  readonly selectedLabel = computed(() => {
    const date = this.selectedDate();
    if (!date) return '';
    const local = new Date(date + 'T12:00:00');
    return (
      new Intl.DateTimeFormat('vi-VN', { weekday: 'long' }).format(local) +
      '\n' +
      new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' }).format(local)
    );
  });
  readonly colors = colors;
  readonly categories = categories;
  readonly categoryLabels = [
    'Ăn uống',
    'Đi lại',
    'Mua sắm',
    'Hóa đơn',
    'Giải trí',
    'Sức khỏe',
    'Khác',
  ];
  readonly colorNames = preference('palette');
  readonly defaults = ['Xanh biển', 'Bạc hà', 'Vàng mật ong', 'Cam đào', 'Xanh ngọc', 'Xám bạc', 'Tím lavender', 'Hồng san hô'];
  readonly palette = computed(() => this.colors.map((c,i) => this.colorNames.get(c) || this.defaults[i]));
  get colorLabels() { return this.palette(); }
  readonly quickText = signal('');
  readonly quickRequested = signal(false);
  readonly noticeInset = signal(16);
  readonly error = signal('');
  readonly notice = signal('');
  readonly undoEntry = signal<UndoEntry | undefined>(undefined);
  readonly busy = signal(false);
  readonly leaveFor = signal<Screen | undefined>(undefined);
  readonly undoAvailable = computed(() => this.canUndo(this.undoEntry()));
  canUndo(entry?: UndoEntry): boolean {
    const data = this.service.data();
    if (!entry || entry.dataRev < data.lastRestoreRev) return false;
    return entry.images.every((image) => {
      const current = data[image.table].find((row) => row.id === image.id);
      return image.after ? current?.rev === image.after.rev : current === undefined;
    });
  }
  readonly editing = signal(false);
  readonly detailId = signal<string | undefined>(undefined);
  readonly detail = computed(() =>
    this.service.data().tasks.find((task) => task.id === this.detailId()),
  );
  private readonly router = inject(Router);
  private readonly paths: Record<Screen, string> = {
    'Việc có lịch': '/',
    'Chưa xếp lịch': '/chua-xep-lich',
    'Chi tiêu': '/chi-tieu',
    Note: '/note',
    'Sao lưu': '/sao-luu',
  };
  constructor() {
    // Follow the month change even if another day of that month was selected.
    // Browsing historical months and editing a dated record remain independent.
    let financeMonth = this.calendar.today().slice(0, 7);
    effect(() => {
      if (this.screen() !== 'Chi tiêu') return;
      const today = this.calendar.today();
      const month = today.slice(0, 7);
      if (month !== financeMonth && untracked(this.selectedDate).slice(0, 7) === financeMonth) {
        this.calendar.select(today);
      }
      financeMonth = month;
    });
    effect(() => {
      if (!this.service.ready()) return;
      const user = this.service.auth.user();
      const cancelled = this.service.auth.oauthCancelled();
      if (!user && cancelled) {
        untracked(() => {
          const intent = this.takeAccountIntent();
          this.service.auth.oauthCancelled.set(false);
          if (intent) void this.restoreAccountIntent(intent, false);
        });
        return;
      }
      if (!user || this.service.scope() !== user.id) return;
      untracked(() => {
        const action = this.afterAccount;
        this.afterAccount = undefined;
        this.accountIntent = undefined;
        this.accountOpen.set(false);
        const intent = this.takeAccountIntent();
        if (action) setTimeout(action);
        else if (intent) void this.restoreAccountIntent(intent, true);
      });
    });
    effect(() => {
      const scope = this.service.scope();
      if (!scope) return;
      untracked(() => {
        this.draft.switchScope(scope);
        this.quickRequested.set(false);
        this.query.set('');
        this.editing.set(false);
        this.detailId.set(undefined);
        this.undoEntry.set(undefined);
        this.pending.set(undefined);
        this.importPreview.set(undefined);
        this.error.set('');
        this.notice.set('');
        this.leaveFor.set(undefined);
        this.noteAction.set(undefined);
        try {
          const saved =
            scope === 'signed-out'
              ? {}
              : JSON.parse(localStorage.getItem('sidekick-quick-' + scope) ?? '{}');
          this.quickText.set(saved.text ?? '');
          this.quickUnscheduled.set(saved.unscheduled ?? '');
        } catch {
          this.quickText.set('');
          this.quickUnscheduled.set('');
        }
      });
    });
    effect(() => {
      const scope = this.service.scope(),
        text = this.quickText(),
        unscheduled = this.quickUnscheduled();
      if (scope && scope !== 'signed-out') {
        try {
          localStorage.setItem('sidekick-quick-' + scope, JSON.stringify({ text, unscheduled }));
        } catch {
          /* Keep in memory. */
        }
      }
    });
    const subscription = this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        requestAnimationFrame(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
        const path = event.urlAfterRedirects.split('?')[0];
        this.screen.set(
          (Object.keys(this.paths) as Screen[]).find((key) => this.paths[key] === path) ??
            'Việc có lịch',
        );
      }
    });
    inject(DestroyRef).onDestroy(() => {
      subscription.unsubscribe();
      clearTimeout(this.timer);
    });
  }
  showDetails(task: Task): void {
    this.detailId.set(task.id);
  }
  showDay(date: string): void {
    this.selectedDate.set(date);
    setTimeout(() => {
      const list = document.querySelector<HTMLElement>('.daily-tasks');
      const overview = list?.closest('details');
      if (overview) overview.open = true;
      list?.scrollIntoView({ block: 'nearest' });
      list?.focus();
    });
  }
  createAt(slot: { date: string; start: number; end?: number }): void {
    if (
      !this.requireAccount(() => this.createAt(slot), {
        kind: 'slot',
        screen: 'Việc có lịch',
        date: slot.date,
        start: slot.start,
        end: slot.end,
      })
    )
      return;
    this.open(undefined, 'Việc có lịch', () => {
      this.selectedDate.set(slot.date);
      this.date = slot.date;
      this.scheduled = true;
      this.start = formatTime(slot.start);
      this.end = formatTime(slot.end ?? Math.min(slot.start + 60, 1440));
      this.original = this.formState();
    });
  }
  detailEdit(task: Task): void {
    this.detailId.set(undefined);
    this.open(task, task.date ? 'Việc có lịch' : 'Chưa xếp lịch');
  }
  async detailAction(action: 'toggle' | 'unschedule' | 'delete', task: Task): Promise<void> {
    if (action === 'toggle') await this.toggle(task);
    if (action === 'unschedule') await this.unschedule(task);
    if (action === 'delete') await this.remove(task);
    if (!this.error()) this.detailId.set(undefined);
  }
  readonly pending = signal<Backup | undefined>(undefined);
  readonly scheduledCount = computed(
    () => this.pending()?.tasks.filter((task) => task.date).length ?? 0,
  );
  recordsFor(screen: Screen): Exclude<RecordValue,{cap:number}|{source:string}>[] {
    const data = this.service.data();
    if (screen === 'Note') return searchNotes(data.notes, this.query());
    if (screen === 'Chi tiêu')
      return data.expenses.filter((row) => row.date === this.selectedDate());
    const tasks = data.tasks.filter((task) =>
      screen === 'Chưa xếp lịch' ? !task.date : task.date === this.selectedDate(),
    );
    return screen === 'Việc có lịch'
      ? tasks.sort(
          (a, b) =>
            (a.start ?? 0) - (b.start ?? 0) ||
            (b.end ?? 0) - (a.end ?? 0) ||
            a.id.localeCompare(b.id),
        )
      : tasks;
  }
  readonly rows = computed(() => this.recordsFor(this.screen()));
  readonly query = signal('');
  readonly expenseTotals = computed(() =>
    expenseSummary(this.service.data().expenses, this.selectedDate()),
  );
  readonly dayTotal = computed(() => this.expenseTotals().day);
  readonly monthTotal = computed(() => this.expenseTotals().month);
  readonly noteAction = signal<(() => void) | undefined>(undefined);
  hasChanges(): boolean {
    return this.editing() && this.formState() !== this.original;
  }
  requestNote(row?: Note, template?: { title: string; body: string }): void {
    this.open(row, 'Note', () => {
      if (template) {
        this.title = template.title;
        this.body = template.body;
      }
    });
  }

  closeNote(): void {
    const action = () => this.editing.set(false);
    if (this.hasChanges()) this.noteAction.set(action);
    else action();
  }
  continueEditing(): void {
    this.leaveFor.set(undefined);
    this.noteAction.set(undefined);
  }
  readonly draft = inject(DraftService);
  readonly importPreview = signal<import('../core/backup/import').ImportPreview | undefined>(
    undefined,
  );
  readonly importChoices: Record<string, 'local' | 'incoming'> = {};
  async previewDevice(): Promise<void> {
    const scope = this.service.scope();
    if (!this.service.deviceEnabled || scope !== this.service.auth.user()?.id) return;
    this.pending.set(undefined);
    this.importPreview.set(undefined);
    for (const key of Object.keys(this.importChoices)) delete this.importChoices[key];
    await this.perform(async () => {
      const [{ Database }, { exportBackup }] = await Promise.all([
        import('../core/db/database'), import('../core/backup/backup'),
      ]);
      const local = new Database('sidekick-device');
      try {
        const backup = await exportBackup(local, this.service.clock.now);
        if (scope !== this.service.scope()) return;
        const preview = await this.service.preview(backup);
        if (scope !== this.service.scope()) return;
        this.importPreview.set(preview);
        this.pending.set(backup);
      } finally {
        local.close();
      }
    });
  }
  async importAccount(): Promise<void> {
    const preview = this.importPreview();
    if (!preview) return;
    await this.perform(async () => {
      await this.service.import(preview, this.importChoices);
      this.pending.set(undefined);
      this.importPreview.set(undefined);
      this.success('Đã nhập trên máy. Kiểm tra trạng thái đồng bộ trước khi rời.');
    });
  }
  get id(): Draft['id'] {
    return this.draft.value().id;
  }
  set id(value: Draft['id']) {
    this.draft.set('id', value);
  }
  get title(): string {
    return this.draft.value().title;
  }
  set title(value: string) {
    this.draft.set('title', value);
  }
  get body(): string {
    return this.draft.value().body;
  }
  set body(value: string) {
    this.draft.set('body', value);
  }
  get date(): string {
    return this.draft.value().date;
  }
  set date(value: string) {
    this.draft.set('date', value);
  }
  get start(): string {
    return this.draft.value().start;
  }
  set start(value: string) {
    this.draft.set('start', value);
  }
  get end(): string {
    return this.draft.value().end;
  }
  set end(value: string) {
    this.draft.set('end', value);
  }
  get color(): Draft['color'] {
    return this.draft.value().color;
  }
  set color(value: Draft['color']) {
    this.draft.set('color', value);
  }
  get category(): Draft['category'] {
    return this.draft.value().category;
  }
  set category(value: Draft['category']) {
    this.draft.set('category', value);
  }
  get incomeSource(){return this.draft.value().source;}
  set incomeSource(value:Draft['source']){this.draft.set('source',value);}
  get amount(): number {
    return this.draft.value().amount;
  }
  set amount(value: number) {
    this.draft.set('amount', value);
  }
  get scheduled(): boolean {
    return this.draft.value().scheduled;
  }
  set scheduled(value: boolean) {
    this.draft.set('scheduled', value);
  }
  private timer?: ReturnType<typeof setTimeout>;
  private original = '';
  private formVersion = 0;
  readonly time = formatTime;
  readonly formattedDate = formatDate;
  readonly money = (value: number) => this.finance.hidden() ? '••••' : dong.format(value) + ' đ';
  table(): TableName {
    if (this.formScreen() === 'Note') return 'notes';
    if (this.formScreen() === 'Chi tiêu') return this.incomeSource?'incomes':'expenses';
    return 'tasks';
  }
  formState(): string {
    return JSON.stringify([
      this.title,
      this.body,
      this.date,
      this.start,
      this.end,
      this.color,
      this.category,this.incomeSource,
      this.amount,
      this.scheduled,
      this.draft.value().board,
    ]);
  }
  canLeave(url: string): boolean {
    if (this.editing() && this.formState() !== this.original) {
      this.leaveFor.set(
        (Object.keys(this.paths) as Screen[]).find(
          (key) => this.paths[key] === url.split('?')[0],
        ) ?? 'Việc có lịch',
      );
      return false;
    }
    this.editing.set(false);
    this.detailId.set(undefined);
    return true;
  }
  changeScreen(screen: Screen): void {
    if (this.editing() && this.formState() !== this.original) {
      this.leaveFor.set(screen);
      return;
    }
    this.editing.set(false);
    void this.router.navigateByUrl(this.paths[screen]);
    this.detailId.set(undefined);
    this.error.set('');
  }
  discardAndLeave(): void {
    const screen = this.leaveFor();
    const action = this.noteAction();
    this.noteAction.set(undefined);
    this.leaveFor.set(undefined);
    this.formVersion++;
    this.draft.discard();
    this.editing.set(false);
    if (action) action();
    else if (screen) void this.router.navigateByUrl(this.paths[screen]);
  }
  async saveAndLeave(): Promise<void> {
    await this.save();
    if (!this.editing()) this.discardAndLeave();
  }
  requestForm(screen: Screen): void {
    this.open(undefined, screen);
  }
  schedule(row: RecordValue): void {
    this.open(row, 'Việc có lịch', () => {
      this.scheduled = true;
      if (this.inPlanner()) {
        this.original = this.formState();
        this.draft.markSaved();
      }
    });
  }
  open(row?: RecordValue, origin: Screen = this.screen(), configure?: () => void): void {
    if (this.busy()) return;
    if (row && 'cap' in row) return;
    if (this.hasChanges()) {
      const scope = this.service.scope();
      const db = this.service.db;
      this.noteAction.set(() => {
        if (!row) { this.open(undefined, origin, configure); return; }
        const table = 'body' in row ? 'notes' : 'source' in row?'incomes':'amount' in row ? 'expenses' : 'tasks';
        // Saving the current form may have advanced this record's revision.
        void db.records(table).get(row.id).then(current => {
          if (scope !== this.service.scope()) return;
          if (current) this.open(current, origin, configure);
          else this.error.set('Bản ghi đã bị xóa. Chọn lại từ danh sách.');
        }).catch(() => {
          if (scope === this.service.scope()) this.error.set('Không mở được bản ghi. Thử lại.');
        });
      });
      return;
    }
    if (
      !this.requireAccount(() => this.open(undefined, origin, configure), {
        kind: 'form',
        screen: origin,
        date: this.selectedDate(),
      })
    )
      return;
    this.formVersion++;
    this.focusTime = false;
    this.copying.set(false);
    this.error.set('');
    this.formScreen.set(
      row
        ? 'body' in row
          ? 'Note'
          : 'amount' in row
            ? 'Chi tiêu'
            : row.date
              ? 'Việc có lịch'
              : 'Chưa xếp lịch'
        : origin,
    );
    this.detailId.set(undefined);
    this.id = row?.id;
    this.draft.set('expectedRev', row?.rev);
    this.draft.set('screen', this.formScreen());
    this.title = row ? ('text' in row ? row.text : row.title) : '';
    this.body = row
      ? 'body' in row
        ? row.body
        : 'description' in row
          ? (row.description ?? '')
          : ''
      : '';
    this.date = row && 'date' in row ? (row.date ?? this.selectedDate()) : this.selectedDate();
    this.start = row && 'start' in row && row.start !== undefined ? formatTime(row.start) : '09:00';
    this.end = row && 'end' in row && row.end !== undefined ? formatTime(row.end) : '10:00';
    this.scheduled = row
      ? 'date' in row && row.date !== undefined
      : this.formScreen() === 'Việc có lịch';
    const task = row && 'status' in row ? row : undefined;
    this.draft.set('board', this.formScreen() === 'Chưa xếp lịch' ? {
      job: task?.job,
      priority: task?.priority,
      stage: task?.stage,
      progress: task?.status==='done'?100:task?.progress,
      due: task?.due,
      focusDay: task?.focusDay,
    } : undefined);
    this.color = row && 'color' in row ? row.color : 'blue';
    this.incomeSource=row && 'source' in row ? row.source : undefined;
    this.category = row && 'category' in row ? row.category : this.finance.category();
    this.amount = row && 'amount' in row ? row.amount : 0;
    this.original = this.formState();
    // Populating the editor writes through DraftService. Only subsequent edits are unsaved.
    this.draft.markSaved();
    this.editing.set(true);
    configure?.();
  }
  async openResult(table: TableName, id: string): Promise<void> {
    if (this.busy()) return;
    const scope = this.service.scope();
    if (this.hasChanges()) {
      this.noteAction.set(() => {
        if (this.service.scope() === scope) void this.openResult(table, id);
      });
      return;
    }
    const get = () => this.service.data()[table].find((item) => item.id === id);
    const row = get();
    if (!row) {
      this.error.set('Bản ghi không còn tồn tại.');
      return;
    }
    const screen: Screen =
      'body' in row
        ? 'Note'
        : 'status' in row
          ? row.date
            ? 'Việc có lịch'
            : 'Chưa xếp lịch'
          : 'Chi tiêu';
    if (this.editing()) this.draft.discard();
    this.editing.set(false);
    if (this.screen() !== screen && !(await this.router.navigateByUrl(this.paths[screen]))) return;
    if (this.service.scope() !== scope) return;
    const latest = get();
    if (!latest) {
      this.error.set('Bản ghi không còn tồn tại.');
      return;
    }
    this.detailId.set(undefined);
    if ('date' in latest && latest.date) this.selectedDate.set(latest.date);
    if ('cap' in latest) {
      this.selectedDate.set(latest.id + '-01');
      requestAnimationFrame(() =>
        document.querySelector('.budget')?.scrollIntoView({ block: 'center' }),
      );
    } else this.open(latest, screen);
  }
  async resumeDraft(): Promise<void> {
    if (!this.draft.pending()) return;
    const scope = this.service.scope();
    const screen = this.draft.value().screen ?? 'Việc có lịch';
    this.editing.set(false);
    // Finish navigation while the editor is closed so its unsaved-change guard
    // cannot mistake the restored draft for a form being left behind.
    if (this.screen() !== screen && !(await this.router.navigateByUrl(this.paths[screen]))) return;
    if (this.service.scope() !== scope) return;
    this.formScreen.set(screen);
    this.original = '';
    this.editing.set(true);
  }
  cancel(): void {
    if (this.busy() && this.inPlanner()) return;
    if (this.formState() === this.original || window.confirm('Bỏ thay đổi đang nhập?')) {
      this.formVersion++;
      this.error.set('');
      this.draft.discard();
      this.editing.set(false);
    }
  }
  async perform(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch (error: unknown) {
      this.error.set(
        error instanceof $ZodError
          ? 'Kiểm tra tên, ngày giờ và các giới hạn trong form.'
          : error instanceof Error
            ? error.message
            : 'Không lưu được dữ liệu. Hãy thử lại.',
      );
    } finally {
      this.busy.set(false);
    }
  }
  success(message: string, entry?: UndoEntry): void {
    clearTimeout(this.timer);
    this.notice.set(message);
    this.undoEntry.set(entry);
    this.timer = setTimeout(() => this.notice.set(''), entry && this.calendar.wide() ? 4500 : 1000);
  }
  async save(keepNoteOpen = false, explicit = false): Promise<void> {
    await this.perform(async () => {
      const scope = this.service.scope();
      const version = this.formVersion;
      const savedForm = this.formState();
      if (!this.title.trim() || this.title.trim().length > 120)
        throw new Error('Nhập tên hoặc nội dung từ 1 đến 120 ký tự.');
      if (
        this.table() === 'tasks' &&
        this.scheduled &&
        this.end &&
        parseTime(this.end, true) <= parseTime(this.start)
      )
        throw new Error('Giờ kết thúc phải sau giờ bắt đầu. Tạo hai việc riêng nếu qua nửa đêm.');
      if (
        this.formScreen() === 'Chi tiêu' &&
        (!Number.isInteger(this.amount) || this.amount < 1 || this.amount > 999999999)
      )
        throw new Error('Nhập số tiền nguyên từ 1 đến 999.999.999 đồng.');
      let patch: Record<string, unknown>;
      if (this.table() === 'notes') patch = { title: this.title, body: this.body };
      else if(this.table()==='incomes') patch={text:this.title,date:this.date,amount:this.amount,source:this.incomeSource,createdBy:'manual'};
      else if (this.table() === 'expenses')
        patch = {
          text: this.title,
          date: this.date,
          amount: this.amount,
          category: this.category,
          createdBy: 'manual',
        };
      else
        patch = {
          title: this.title,
          ...this.draft.value().board,
          description: this.body,
          color: this.color,
          ...(!this.id ? { status: 'todo', createdBy: 'manual' } : {}),
          date: this.scheduled ? this.date : undefined,
          start: this.scheduled ? parseTime(this.start) : undefined,
          end: this.scheduled
            ? parseTime(this.end || formatTime(Math.min(parseTime(this.start) + 60, 1440)), true)
            : undefined,
        };
      if(this.table()==='tasks' && this.draft.value().board){
        const value=this.draft.value().board?.progress;
        if(value!==undefined && (!Number.isInteger(value)||value<0||value>100)) throw new Error("Tiến độ phải là số nguyên từ 0 đến 100.");
        if(value===100){
          // Completion is represented by status. Keep the last percentage for reopening.
          delete patch['progress'];
          patch['status']='done';
        } else if(value!==undefined) patch['status']='todo';
      }
      const entry = await this.service.operations.applyBatch([
        { table: this.table(), id: this.id, expectedRev: this.draft.value().expectedRev, patch },
      ]);
      if (scope !== this.service.scope() || version !== this.formVersion) return;
      const savedExpense = entry.images[0]?.after;
      if (savedExpense && 'category' in savedExpense) this.finance.set({ category: savedExpense.category });
      if (keepNoteOpen && this.formScreen() === 'Note' && this.editing()) {
        const saved = entry.images[0].after!;
        this.id = saved.id;
        this.draft.set('expectedRev', saved.rev);
        this.original = savedForm;
        if (this.formState() === savedForm) {
          this.draft.markSaved();
          if (explicit) this.success('Đã lưu ghi chú.', entry);
        }
      } else {
        this.editing.set(false);
        this.draft.markSaved();
        this.success('Đã lưu thay đổi.', entry);
      }
    });
  }
  async addUnscheduled(): Promise<void> {
    await this.perform(async () => {
      const title = this.quickUnscheduled().trim();
      if (!title || title.length > 120) throw new Error('Nhập tên việc từ 1 đến 120 ký tự.');
      const entry = await this.service.operations.applyBatch([
        { table: 'tasks', patch: { title, color: 'blue', status: 'todo', createdBy: 'manual' } },
      ]);
      this.quickUnscheduled.set('');
      this.success('Đã thêm việc “' + title + '”.', entry);
    });
  }
  async removeEditingExpense(): Promise<void> {
    const row=(this.incomeSource?this.service.data().incomes:this.service.data().expenses).find(r=>r.id===this.id);
    if(row && row.rev!==this.draft.value().expectedRev){this.error.set('Giao dịch đã đổi. Vui lòng mở lại trước khi xóa.');return;}
    if (row) await this.remove(row);
  }
  async moveExpense(change: { expense: Expense; date: string }): Promise<void> {
    await this.perform(async () => {
      const entry = await this.service.operations.applyBatch([
        {
          table: 'expenses',
          id: change.expense.id,
          expectedRev: change.expense.rev,
          patch: { date: change.date },
        },
      ]);
      this.selectedDate.set(change.date);
      this.success(
        'Đã đổi ngày cho “' + change.expense.text + '”, ' + formatDate(change.date) + '.',
        entry,
      );
    });
  }
  focusTime = false;
  readonly copying = signal(false);
  readonly editingTask = computed(() => this.service.data().tasks.find(t => t.id === this.id));
  readonly clash = computed(() => {
    if (!this.editing() || !this.scheduled || !this.inPlanner()) return;
    try {
      const start = parseTime(this.start);
      const end = this.end ? parseTime(this.end, true) : Math.min(start + 60, 1440);
      if (end > start) return this.conflict(this.date, start, end, this.id);
    } catch {
      // Incomplete time inputs are validated when saving.
    }
    return undefined;
  });
  conflict(date: string, start: number, end: number, except?: string) {
    return this.service.data().tasks.find(t => t.id !== except && t.date === date &&
      t.start !== undefined && t.end !== undefined && start < t.end && end > t.start);
  }
  duplicate(task: Task) {
    const { date, start, end } = task;
    if (!date || start === undefined || end === undefined || this.busy()) return;
    if (this.editing() && this.hasChanges()) {
      if (!window.confirm('Bỏ thay đổi và nhân đôi công việc gốc?')) return;
      this.draft.discard();
      this.editing.set(false);
    }
    const duration = end - start;
    const tomorrow = end + duration > 1440;
    this.open(undefined, 'Việc có lịch', () => {
      this.copying.set(true);
      this.title = task.title;
      this.body = task.description ?? '';
      this.color = task.color;
      this.date = tomorrow ? shiftDate(date, 1) : date;
      this.start = formatTime(tomorrow ? start : end);
      this.end = formatTime(tomorrow ? end : end + duration);
      this.original = this.formState();
    });
  }
  async copyAt(task: Task, date: string, start: number, end: number) {
    const clash = this.conflict(date, start, end);
    if (clash && !window.confirm('Trùng giờ với “' + clash.title + '”. Vẫn nhân đôi?')) return;
    await this.perform(async () => {
      const entry = await this.service.operations.applyBatch([{
        table: 'tasks', patch: { title: task.title, color: task.color, description: task.description,
          status: 'todo', createdBy: 'manual', date, start, end }
      }]);
      this.success('Đã nhân đôi công việc.', entry);
    });
  }
  async recolor(task: Task, color: Task['color']) {
    if (task.color === color) return;
    await this.perform(async () => {
      const entry = await this.service.operations.applyBatch([{
        table: 'tasks', id: task.id, expectedRev: task.rev, patch: { color }
      }]);
      this.success('Đã đổi màu.', entry);
    });
  }
  async moveTomorrow(task: Task) {
    if (task.start === undefined || task.end === undefined) return;
    const date = shiftDate(this.calendar.today(), 1);
    const clash = this.conflict(date, task.start, task.end, task.id);
    if (clash && !window.confirm('Trùng giờ với “' + clash.title + '”. Vẫn chuyển?')) return;
    await this.moveTask({ task, date, start: task.start, end: task.end });
  }
  async moveTask(change: { task: Task; date: string; start: number; end: number }): Promise<void> {
    await this.perform(async () => {
      const entry = await this.service.operations.applyBatch([
        {
          table: 'tasks',
          id: change.task.id,
          expectedRev: change.task.rev,
          patch: { date: change.date, start: change.start, end: change.end },
        },
      ]);
      this.selectedDate.set(change.date);
      this.success(
        'Đã đổi lịch cho “' +
          change.task.title +
          '”, ' +
          formatDate(change.date) +
          ', ' +
          formatTime(change.start) +
          '–' +
          formatTime(change.end) +
          '.',
        entry,
      );
    });
  }
  async remove(row: RecordValue): Promise<void> {
    if('cap' in row)return;
    const scope = this.service.scope();
    await this.perform(async () => {
      const entry = await this.service.operations.applyBatch([
        {
          table: 'body' in row ? 'notes' : 'source' in row?'incomes':'amount' in row ? 'expenses' : 'tasks',
          id: row.id,
          remove: true,
          expectedRev: row.rev,
        },
      ]);
      if (scope !== this.service.scope()) return;
      if (this.id === row.id && this.table() === ('body' in row ? 'notes' : 'source' in row?'incomes':'amount' in row ? 'expenses' : 'tasks')) {
        this.formVersion++;
        this.draft.discard();
        this.editing.set(false);
      }
      this.success('Đã xóa.', entry);
    });
  }
  async removeNotes(rows: Note[]): Promise<void> {
    if (!rows.length) return;
    const scope = this.service.scope();
    await this.perform(async () => {
      const entry = await this.service.operations.applyBatch(rows.map(row => ({
        table: 'notes' as const, id: row.id, remove: true, expectedRev: row.rev,
      })));
      if (scope !== this.service.scope()) return;
      if (this.formScreen() === 'Note' && rows.some(row => row.id === this.id)) {
        this.formVersion++;
        this.draft.discard();
        this.editing.set(false);
      }
      this.success('Đã xóa ' + rows.length + ' ghi chú.', entry);
    });
  }
  async toggle(row: RecordValue): Promise<void> {
    if (!('status' in row)) return;
    await this.perform(async () => {
      const entry = await this.service.operations.applyBatch([
        {
          table: 'tasks',
          id: row.id,
          expectedRev: row.rev,
          patch: { status: row.status === 'done' ? 'todo' : 'done' },
        },
      ]);
      this.success('Đã đổi trạng thái.', entry);
    });
  }
  async unschedule(row: RecordValue): Promise<void> {
    await this.perform(async () => {
      const entry = await this.service.operations.applyBatch([
        {
          table: 'tasks',
          id: row.id,
          expectedRev: row.rev,
          patch: { date: undefined, start: undefined, end: undefined },
        },
      ]);
      this.success('Đã bỏ xếp lịch.', entry);
    });
  }
  async undo(entry = this.undoEntry()): Promise<void> {
    if (!entry) return;
    await this.perform(async () => {
      await this.service.operations.undo(entry.id);
      if (
        this.editing() &&
        !this.hasChanges() &&
        entry.images.some((image) => image.id === this.id && image.after)
      ) {
        this.cancel();
      }
      this.success('Đã hoàn tác.');
    });
  }
  async download(data: Backup): Promise<void> {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    );
    try {
      const link = document.createElement('a');
      link.href = url;
      const day = today(() => new Date(data.exportedAt));
      link.download = 'sidekick-sao-luu-' + day + '.json';
      document.body.append(link);
      link.click();
      link.remove();
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }
  async export(): Promise<boolean> {
    let exported = false;
    const scope = this.service.scope();
    const db = this.service.db;
    await this.perform(async () => {
      const { exportBackup } = await import('../core/backup/backup');
      const backup = await exportBackup(db, this.service.clock.now);
      if (scope !== this.service.scope()) return;
      await this.download(backup);
      this.success('Đã xuất bản sao.');
      exported = scope === this.service.scope();
    });
    return exported;
  }
  async readFile(event: Event): Promise<void> {
    if (this.guest()) {
      (event.target as HTMLInputElement).value = '';
      return;
    }
    const scope = this.service.scope();
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.pending.set(undefined);
    this.importPreview.set(undefined);
    for (const key of Object.keys(this.importChoices)) delete this.importChoices[key];
    if (!file) return;
    await this.perform(async () => {
      const { readBackup } = await import('../core/backup/backup');
      const backup = await readBackup(file);
      if (this.service.scope() !== scope) return;
      const preview = this.service.db.accountId ? await this.service.preview(backup) : undefined;
      if (this.service.scope() !== scope) return;
      this.importPreview.set(preview);
      this.pending.set(backup);
    });
    input.value = '';
  }
  async restore(): Promise<void> {
    const pending = this.pending();
    if (!pending) return;
    if (this.service.db.accountId)
      throw new Error('Dùng luồng nhập tài khoản có kiểm tra ID trùng.');
    await this.perform(async () => {
      const { restoreBackup } = await import('../core/backup/backup');
      await restoreBackup(
        this.service.db,
        pending,
        (data) => this.download(data),
        this.service.clock.now,
      );
      void this.service.storage.afterWrite();
      this.service.operations.history.length = 0;
      this.pending.set(undefined);
      this.success('Đã khôi phục dữ liệu.');
    });
  }
}
