import { Component, inject } from '@angular/core';
import { Workspace } from '../workspace';
import { Unscheduled } from '../components/unscheduled';
import { ExpensesPage } from './expenses';
@Component({ imports: [Unscheduled, ExpensesPage], templateUrl: './tasks.html' })
export class TaskPage {
  readonly state = inject(Workspace);
}
