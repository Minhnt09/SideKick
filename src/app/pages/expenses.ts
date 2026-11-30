import { Component, inject } from '@angular/core';
import { Workspace } from '../workspace';
import { RecordForm } from '../components/record-form';
import { RecordList } from '../components/record-list';
import { ExpenseWeek } from '../components/expense-week';
@Component({ imports: [ExpenseWeek, RecordForm, RecordList], templateUrl: './expenses.html' })
export class ExpensesPage {
  readonly state = inject(Workspace);
}
