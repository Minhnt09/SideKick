import { QuickEntry } from './quick-entry';
import { CapturePanel } from './capture-panel';
import type { Change } from '../../core/operations/operations';
import { Component, computed, inject, signal, linkedSignal } from '@angular/core';
import { Workspace } from '../workspace';
import { ExpenseMonth, shiftMonth } from './expense-month';
import { ExpenseWeek } from './expense-week';
import { RecordList } from './record-list';
import type { Expense } from '../../core/db/schemas';
import { daysInMonth } from '../../core/lib/date';

type Group = Expense['category'];
const palette: Record<Group, string> = {
  food: 'var(--accent)',
  transport: '#BA985F',
  shopping: 'var(--coral)',
  bills: '#769792',
  fun: '#899660',
  health: '#C48D74',
  other: '#969489',
};

@Component({
  selector: 'app-finance-dashboard',
  imports: [QuickEntry, CapturePanel, ExpenseMonth, ExpenseWeek, RecordList],
  templateUrl: './finance-dashboard.html',
})
export class FinanceDashboard {
  readonly setIncome = () => {
    this.state.incomeSource = 'salary';
    this.incomeOpen.set(true);
  };
  readonly state = inject(Workspace);
  readonly wide = this.state.calendar.wide;
  readonly month = computed(() => this.state.selectedDate().slice(0, 7));
  readonly label = computed(() => this.month().slice(5) + '/' + this.month().slice(0, 4));
  readonly incomeRows = computed(() =>
    this.state.service
      .data()
      .incomes.filter((r) => r.date.startsWith(this.month() + '-'))
      .sort((a, b) => b.date.localeCompare(a.date)),
  );
  readonly income = computed(() => this.incomeRows().reduce((a, r) => a + r.amount, 0));
  readonly incomeOpen = linkedSignal(() => {
    this.month();
    this.state.service.scope();
    return false;
  });
  readonly incomeLimit = signal(20);
  readonly sources = {
    salary: 'Lương',
    bonus: 'Thưởng',
    business: 'Kinh doanh',
    gift: 'Quà tặng',
    other: 'Khác',
  };
  readonly currentBudget = computed(() => this.budgetFor(this.month()));
  readonly cap = computed(() => this.currentBudget()?.cap ?? 0);
  readonly percent = computed(() =>
    this.cap() ? (this.state.monthTotal() * 100) / this.cap() : 0,
  );
  readonly percentLabel = computed(() =>
    this.percent() > 100 && this.percent() < 101
      ? '>100'
      : Math.floor(this.percent()).toLocaleString('vi-VN'),
  );
  readonly previous = computed(
    () => this.budgetFor(shiftMonth(this.state.selectedDate(), -1).slice(0, 7))?.cap,
  );
  readonly editor = linkedSignal(() => {
    this.month();
    this.state.service.scope();
    return false;
  });
  readonly amount = signal('');
  readonly copy = signal(false);
  private firstRev = 0;
  private nextRev = 0;
  readonly next = computed(() => shiftMonth(this.state.selectedDate(), 1).slice(0, 7));
  private budgetFor(month: string) {
    return this.state.service.data().monthlyBudgets.find((b) => b.id === month);
  }
  beginBudget() {
    if (!this.state.requireAccount(() => this.beginBudget())) return;
    this.firstRev = this.currentBudget()?.rev ?? 0;
    this.nextRev = this.budgetFor(this.next())?.rev ?? 0;
    this.amount.set(this.cap() ? String(this.cap()) : '');
    this.copy.set(false);
    this.editor.set(true);
  }
  async saveBudget(clear = false) {
    if (!this.editor() || this.state.guest()) return;
    const value = this.amount().trim();
    const cap = clear ? 0 : Number(value.replaceAll('.', ''));
    if (!clear && (!/^(?:[0-9]{1,9}|[0-9]{1,3}(?:\.[0-9]{3}){1,2})$/.test(value) || cap < 1)) {
      this.state.error.set('Nhập hạn mức từ 1 đến 999.999.999 đồng.');
      return;
    }
    const scope = this.state.service.scope(),
      month = this.month();
    const changes: Change[] = [
      { table: 'monthlyBudgets', id: month, expectedRev: this.firstRev, patch: { cap } },
    ];
    if (!clear && this.copy() && this.next() !== month)
      changes.push({
        table: 'monthlyBudgets',
        id: this.next(),
        expectedRev: this.nextRev,
        patch: { cap },
      });
    await this.state.perform(async () => {
      const entry = await this.state.service.operations.applyBatch(changes);
      if (scope !== this.state.service.scope()) return;
      if (month === this.month()) this.editor.set(false);
      this.state.success(clear ? 'Đã bỏ ngân sách tháng.' : 'Đã lưu ngân sách.', entry);
    });
  }
  readonly rows = computed(() =>
    this.state.service.data().expenses.filter((r) => r.date.startsWith(this.month() + '-')),
  );
  readonly count = computed(() => new Set(this.rows().map((r) => r.date)).size);
  readonly days = computed(() => daysInMonth(+this.month().slice(0, 4), +this.month().slice(5)));
  readonly average = computed(() => Math.round(this.state.monthTotal() / this.days()));
  readonly monthly = this.state.finance.monthly;
  readonly byDay = this.state.finance.byDay;
  readonly filter = linkedSignal<Group | null>(() => {
    this.state.service.scope();
    this.state.selectedDate();
    this.wide();
    return null;
  });
  readonly limit = signal(30);
  readonly matches = computed(() =>
    this.rows()
      .filter((row) => row.category === this.filter())
      .sort((a, b) => b.date.localeCompare(a.date)),
  );
  readonly groups = computed(() => {
    const total = this.state.monthTotal();
    let offset = 0;
    return this.state
      .expenseTotals()
      .groups.map((row, i) => ({ ...row, label: this.state.categoryLabels[i] }))
      .sort((a, b) => b.amount - a.amount)
      .map((row) => {
        const share = total ? (row.amount * 100) / total : 0;
        const gap = Math.min(0.5, share * 0.1);
        const start = offset;
        offset += share;
        return {
          ...row,
          color: palette[row.category],
          percent:
            share > 0 && share < 0.1
              ? '<0,1%'
              : share.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%',
          dash: (share === 100 ? 100 : share - gap) + ' ' + (100 - share + gap),
          offset: -(start + gap / 2),
        };
      });
  });
  readonly selected = computed(() => this.groups().find((g) => g.category === this.filter()));
  choose(category: Group | null) {
    this.filter.set(category === this.filter() ? null : category);
    this.limit.set(30);
  }
  move(delta: number) {
    this.select(shiftMonth(this.state.selectedDate(), delta));
  }
  select(date: string) {
    this.choose(null);
    this.state.calendar.select(date);
  }
  escape() {
    if (this.editor()) this.editor.set(false);
    else if (this.filter()) this.choose(null);
    else this.incomeOpen.set(false);
  }
  togglePrivacy() {
    this.state.finance.set({ hidden: !this.state.finance.hidden() });
  }
  start: Touch | null = null;
  startSwipe(event: TouchEvent) {
    this.start = !this.wide() && event.touches.length === 1 ? event.touches[0] : null;
  }
  finishSwipe(event: TouchEvent) {
    const start = this.start;
    this.start = null;
    if (!start || event.touches.length || this.wide()) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const forward = dx < 0;
    if (
      Math.abs(dx) > 55 &&
      Math.abs(dx) > 2 * Math.abs(end.clientY - start.clientY) &&
      this.byDay() !== forward
    )
      this.tab(forward);
  }
  tab(day: boolean) {
    this.choose(null);
    this.state.finance.set({ byDay: day });
  }
}
