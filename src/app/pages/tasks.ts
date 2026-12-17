import { Component, inject } from '@angular/core';
import { Workspace } from '../workspace';
import { TaskBoard } from '../components/task-board';
@Component({ imports: [TaskBoard], templateUrl: './tasks.html' })
export class TaskPage {
  readonly state = inject(Workspace);
}
