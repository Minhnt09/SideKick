import { Component, computed, inject, signal, linkedSignal } from '@angular/core';
import { Workspace } from '../workspace';
import { ExpenseMonth, shiftMonth } from './expense-month';
import { ExpenseWeek } from './expense-week';
import { RecordList } from './record-list';
import type { Expense } from '../../core/db/schemas';
import { daysInMonth } from '../../core/lib/date';

type Group = Expense['category'];
const palette: Record<Group, string> = {
  food: '#efa545',
  transport: '#a17ace',
  shopping: '#7294e1',
  bills: 'var(--accent)',
  fun: '#dc6776',
  health: '#439bb3',
  other: '#899697',
};

@Component({
  selector: 'app-finance-dashboard',
  imports: [ExpenseMonth, ExpenseWeek, RecordList],
  templateUrl: './finance-dashboard.html',
})
export class FinanceDashboard {
  readonly state = inject(Workspace);
  readonly wide = this.state.calendar.wide;
  readonly month = computed(() => this.state.selectedDate().slice(0, 7));
  readonly label = computed(() => this.month().slice(5) + '/' + this.month().slice(0, 4));
  readonly rows = computed(() =>
    this.state.service.data().expenses.filter((r) => r.date.startsWith(this.month() + '-')),
  );
  readonly count = computed(() => new Set(this.rows().map((r) => r.date)).size);
  readonly days = computed(() => daysInMonth(+this.month().slice(0, 4), +this.month().slice(5)));
  readonly average = computed(() => Math.round(this.state.monthTotal() / this.days()));
  readonly monthly = signal(false);
  readonly byDay = signal(false);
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
    this.byDay.set(day);
  }
}
