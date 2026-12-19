import { Component, computed, inject, input, output } from '@angular/core';
import { Workspace } from '../workspace';
import { dayOfWeek, daysInMonth, formatDate } from '../../core/lib/date';

@Component({
  selector: 'app-expense-month',
  templateUrl: './expense-month.html',
})
export class ExpenseMonth {
  readonly calendarOnly = input(false);
  readonly income = input(0);
  readonly budget = input(0);
  readonly state = inject(Workspace);
  readonly selectDay = output<string>();
  readonly monthChange = output<void>();
  readonly month = computed(() => this.state.selectedDate().slice(0, 7));
  readonly label = computed(
    () => `Tháng ${Number(this.month().slice(5))}/${this.month().slice(0, 4)}`,
  );
  readonly formatDate = formatDate;
  readonly monthRows = computed(() =>
    this.state.service.data().expenses.filter((row) => row.date.startsWith(this.month() + '-')),
  );
  readonly dayCount = computed(() =>
    daysInMonth(Number(this.month().slice(0, 4)), Number(this.month().slice(5))),
  );
  readonly spendingDays = computed(() => new Set(this.monthRows().map((row) => row.date)).size);
  readonly dailyAverage = computed(() => Math.round(this.state.monthTotal() / this.dayCount()));
  readonly cells = computed(() => {
    const month = this.month();
    const count = daysInMonth(Number(month.slice(0, 4)), Number(month.slice(5)));
    const offset = (dayOfWeek(month + '-01') + 6) % 7;
    const totals = new Map<string, number>();
    for (const row of this.monthRows())
      totals.set(row.date, (totals.get(row.date) ?? 0) + row.amount);
    const length = Math.ceil((offset + count) / 7) * 7;
    return Array.from({ length }, (_, index) => {
      const number = index - offset + 1;
      if (number < 1 || number > count) return null;
      const date = month + '-' + String(number).padStart(2, '0');
      return { date, number, amount: totals.get(date) ?? 0, sunday: index % 7 === 6 };
    });
  });
  readonly weeks = computed(() => {
    const cells = this.cells();
    return Array.from({ length: cells.length / 7 }, (_, index) => {
      const days = cells.slice(index * 7, index * 7 + 7).filter((day) => day !== null);
      return {
        range: days[0].number + '–' + days[days.length - 1].number,
        amount: days.reduce((sum, day) => sum + day.amount, 0),
      };
    });
  });
  compact(amount: number): string {
    if (this.state.finance.hidden()) return '••';
    if (!amount) return '0';
    if (amount < 1000) return this.state.money(amount).replace(' đ', '');
    const divisor = amount < 1_000_000 ? 1000 : 1_000_000;
    return (
      new Intl.NumberFormat('vi-VN', { maximumFractionDigits: divisor === 1000 ? 1 : 2 }).format(
        amount / divisor,
      ) + (divisor === 1000 ? 'k' : 'tr')
    );
  }
  changeMonth(delta: number): void {
    this.state.calendar.select(shiftMonth(this.state.selectedDate(), delta));
    this.monthChange.emit();
  }
  currentMonth(): void {
    this.state.calendar.goToday();
    this.monthChange.emit();
  }
}

export function shiftMonth(current: string, delta: number) {
  const serial = Number(current.slice(0, 4)) * 12 + Number(current.slice(5, 7)) - 1 + delta;
  const year = Math.floor(serial / 12),
    month = (serial % 12) + 1;
  if (year < 1 || year > 9999) return current;
  const day = Math.min(Number(current.slice(8)), daysInMonth(year, month));
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
