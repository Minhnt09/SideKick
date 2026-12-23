import { CapturePanel } from '../components/capture-panel';
import { QuickEntry } from '../components/quick-entry';
import { FinanceDashboard } from '../components/finance-dashboard';
import { Component, inject, input, signal, afterEveryRender } from '@angular/core';
import { Workspace } from '../workspace';
import { RecordList } from '../components/record-list';
import { ExpenseSummary } from '../components/expense-summary';
import { ExpenseMonth } from '../components/expense-month';
@Component({
  selector: 'app-expenses',
  imports: [CapturePanel, QuickEntry, FinanceDashboard, ExpenseSummary, ExpenseMonth, RecordList],
  templateUrl: './expenses.html',
})
export class ExpensesPage {
  readonly state = inject(Workspace);
  readonly financeDashboardV3 = new URLSearchParams(location.search).get('finance') !== 'classic';
  readonly showCreate = input(true);
  readonly dayDetailsOpen = signal(false);
  selectDay(date: string): void {
    this.state.calendar.select(date);
    this.dayDetailsOpen.set(true);
  }
  closeDay(): void {
    this.dayDetailsOpen.set(false);
    document.querySelector('.expense-dashboard')?.scrollIntoView({ block: 'start' });
  }
  constructor() {
    let previous: string | undefined;
    afterEveryRender(() => {
      const selected = this.dayDetailsOpen() ? this.state.selectedDate() : undefined;
      if (selected && selected !== previous)
        document.querySelector('.expense-day-details')?.scrollIntoView({ block: 'start' });
      previous = selected;
    });
  }
}
