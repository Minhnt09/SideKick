import { Component, inject } from '@angular/core';
import { Workspace } from '../workspace';
import { Unscheduled } from '../components/unscheduled';
@Component({ imports: [Unscheduled], templateUrl: './tasks.html' })
export class TaskPage {
  readonly state = inject(Workspace);
}
