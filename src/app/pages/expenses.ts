import { Component, inject } from '@angular/core';
import { Workspace } from '../workspace';
import { RecordList } from '../components/record-list';
import { ExpenseSummary } from '../components/expense-summary';
import { ExpenseWeek } from '../components/expense-week';
@Component({
  selector: 'app-expenses',
  imports: [ExpenseSummary, ExpenseWeek, RecordList],
  templateUrl: './expenses.html',
})
export class ExpensesPage {
  readonly state = inject(Workspace);
}
