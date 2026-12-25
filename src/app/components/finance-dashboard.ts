import { QuickEntry } from './quick-entry';
import { CapturePanel } from './capture-panel';
import { Component, computed, inject, signal, linkedSignal } from '@angular/core';
import { Workspace } from '../workspace';
import { ExpenseMonth, shiftMonth } from './expense-month';
import { RecordList } from './record-list';
import type { Expense } from '../../core/db/schemas';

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
  imports: [QuickEntry, CapturePanel, ExpenseMonth, RecordList],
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
  // Both totals use only entries dated in the selected month.
  readonly balance = computed(() => this.income() - this.state.monthTotal());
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
  readonly rows = computed(() =>
    this.state.service.data().expenses.filter((r) => r.date.startsWith(this.month() + '-')),
  );
  readonly recent = computed(() => this.rows().slice().sort((a,b) =>
    b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0,4));
  readonly previous = computed(() => {
    const month = shiftMonth(this.state.selectedDate(), -1).slice(0,7);
    if (month === this.month()) return null;
    const rows = this.state.service.data().expenses.filter(r => r.date.startsWith(month+'-'));
    return rows.length ? rows.reduce((sum,r) => sum+r.amount,0) : null;
  });
  readonly comparison = computed(() => {
    if (this.state.finance.hidden() || !this.rows().length) return '';
    const prior = this.previous();
    if (!prior) return '';
    const delta = this.state.monthTotal() - prior;
    return delta ? 'Chi ' + (delta > 0 ? 'tăng ' : 'giảm ') + this.state.money(Math.abs(delta)) + ' so với tháng trước' : 'Chi bằng tháng trước';
  });
  readonly byDay = signal(true);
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
  select(date: string) {
    this.choose(null);
    this.state.calendar.select(date);
  }
  escape() {
    if (this.filter()) this.choose(null);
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
    const toDay = dx > 0;
    if (
      Math.abs(dx) > 55 &&
      Math.abs(dx) > 2 * Math.abs(end.clientY - start.clientY) &&
      this.byDay() !== toDay
    )
      this.tab(toDay);
  }
  tab(day: boolean) {
    this.choose(null);
    this.byDay.set(day);
  }
}
